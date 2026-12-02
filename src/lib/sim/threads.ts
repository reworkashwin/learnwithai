/**
 * Thread.State transitions (java.lang.Thread.State, Java SE 21) driven by monitor locks,
 * wait/notify, sleep, join and interrupt. Each monitor has an owner, an entry set
 * (threads BLOCKED trying to enter) and a wait set (threads WAITING in wait()).
 * Verified against a real thread on JDK 21 in examples/_fixtures/threads.
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export const meta: SimulationMeta = {
  id: "thread-lifecycle",
  title: "Java thread states, one event at a time",
  fidelity: "spec",
  fidelityNote: "States and transitions follow the Thread.State and Object.wait/notify Javadoc. The key sequence is tested against a real thread on JDK 21. Timing and OS scheduling are not modeled: you decide when each event happens.",
  verifiedAgainst: "JDK 21.0.11 Thread.getState()",
};

export type TState = "NEW" | "RUNNABLE" | "BLOCKED" | "WAITING" | "TIMED_WAITING" | "TERMINATED";
export const STATES: TState[] = ["NEW", "RUNNABLE", "BLOCKED", "WAITING", "TIMED_WAITING", "TERMINATED"];

export interface ThreadsState {
  threads: { name: string; state: TState; reason: string; holds: string[] }[];
  locks: { name: string; owner: string | null; entrySet: string[]; waitSet: string[] }[];
  lastTransition: { thread: string; from: TState | null; to: TState } | null;
  error: string | null;
}

type Op =
  | { t: "new"; th: string }
  | { t: "start"; th: string }
  | { t: "lock" | "unlock" | "wait" | "notify" | "notifyAll"; th: string; lock: string }
  | { t: "sleep" | "wakes" | "end"; th: string }
  | { t: "join" | "interrupt"; th: string; other: string };

export function parseOps(src: string): Op[] {
  const ops: Op[] = [];
  src.split("\n").forEach((raw, i) => {
    const line = raw.replace(/\/\/.*$/, "").trim();
    if (!line) return;
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^new (\w+)$/))) ops.push({ t: "new", th: m[1]! });
    else if ((m = line.match(/^start (\w+)$/))) ops.push({ t: "start", th: m[1]! });
    else if ((m = line.match(/^(\w+) (lock|unlock|wait|notify|notifyAll) (\w+)$/))) ops.push({ t: m[2] as "lock", th: m[1]!, lock: m[3]! });
    else if ((m = line.match(/^(\w+) (sleep|wakes|end)$/))) ops.push({ t: m[2] as "sleep", th: m[1]! });
    else if ((m = line.match(/^(\w+) (join|interrupt) (\w+)$/))) ops.push({ t: m[2] as "join", th: m[1]!, other: m[3]! });
    else throw new InputError(`Line ${i + 1}: "${line}" isn't an event. Examples: "new worker", "start worker", "main lock L", "worker wait L", "main notify L", "worker sleep", "main interrupt worker", "main join worker", "worker end".`);
  });
  if (ops.length > 40) throw new InputError("Please use at most 40 events.");
  return ops;
}

export function run(ops: Op[]): TraceStep<ThreadsState>[] {
  const s: ThreadsState = { threads: [{ name: "main", state: "RUNNABLE", reason: "running main()", holds: [] }], locks: [], lastTransition: null, error: null };
  const tr = new Tracer<ThreadsState>(() => clone(s));
  const th = (n: string) => {
    const t = s.threads.find((x) => x.name === n);
    if (!t) throw new InputError(`There's no thread called "${n}". Create it first with "new ${n}".`);
    return t;
  };
  const lock = (n: string) => {
    let l = s.locks.find((x) => x.name === n);
    if (!l) s.locks.push((l = { name: n, owner: null, entrySet: [], waitSet: [] }));
    return l;
  };
  const set = (t: ThreadsState["threads"][number], to: TState, reason: string) => {
    s.lastTransition = { thread: t.name, from: t.state, to };
    t.state = to;
    t.reason = reason;
  };
  const mustRun = (t: ThreadsState["threads"][number], what: string) => {
    if (t.state !== "RUNNABLE") throw new InputError(`${t.name} is ${t.state}, so it can't ${what}: only a running (RUNNABLE) thread executes code.`);
  };
  const handOff = (l: ReturnType<typeof lock>) => {
    l.owner = null;
    const next = l.entrySet.shift();
    if (next) {
      const n = th(next);
      l.owner = next;
      n.holds.push(l.name);
      set(n, "RUNNABLE", `entered synchronized (${l.name})`);
      return next;
    }
    return null;
  };

  tr.emit("main is running", "Every Java program starts with one thread, main, which is RUNNABLE: it's executing (or ready to execute, if the CPU is busy with something else). The JVM doesn't distinguish \"running right now\" from \"ready to run\": both are RUNNABLE.");

  for (const op of ops) {
    s.error = null;
    try {
      switch (op.t) {
        case "new": {
          if (s.threads.some((x) => x.name === op.th)) throw new InputError(`A thread called ${op.th} already exists.`);
          s.threads.push({ name: op.th, state: "NEW", reason: "created, not started", holds: [] });
          s.lastTransition = { thread: op.th, from: null, to: "NEW" };
          tr.emit(`new Thread("${op.th}")`, `A Thread object exists, but no operating-system thread runs it yet. Its state is NEW. Creating a Thread doesn't run anything: only start() does.`, { focus: [`thread-${op.th}`] });
          break;
        }
        case "start": {
          const t = th(op.th);
          if (t.state !== "NEW") {
            s.error = "IllegalThreadStateException";
            tr.emit(`start() again → IllegalThreadStateException`, `${op.th} is ${t.state}. A thread can be started only once, from NEW. Calling start() again throws IllegalThreadStateException. To run the task again, create a new Thread (or use a thread pool).`, { focus: [`thread-${op.th}`] });
            break;
          }
          set(t, "RUNNABLE", "running run()");
          tr.emit(`${op.th}.start()`, `start() asks the JVM to create a real thread that calls run(). ${op.th} moves from NEW to RUNNABLE. (Calling run() directly would just run the code on the current thread: no new thread at all.)`, { focus: [`thread-${op.th}`] });
          break;
        }
        case "lock": {
          const t = th(op.th);
          mustRun(t, `enter synchronized (${op.lock})`);
          const l = lock(op.lock);
          if (l.owner === op.th) {
            tr.emit(`${op.th} re-enters ${op.lock}`, `${op.th} already owns ${op.lock}. Java monitors are reentrant, so it enters again immediately and stays RUNNABLE.`);
          } else if (l.owner == null) {
            l.owner = op.th;
            t.holds.push(op.lock);
            tr.emit(`${op.th} enters synchronized (${op.lock})`, `${op.lock}'s monitor is free, so ${op.th} becomes its owner and keeps running (RUNNABLE). Until it leaves the synchronized block, no other thread can enter a block synchronized on ${op.lock}.`, { focus: [`lock-${op.lock}`] });
          } else {
            l.entrySet.push(op.th);
            set(t, "BLOCKED", `waiting to enter synchronized (${op.lock}), owned by ${l.owner}`);
            tr.emit(`${op.th} → BLOCKED on ${op.lock}`, `${op.lock} is owned by ${l.owner}, so ${op.th} can't enter the synchronized block. It is BLOCKED: waiting for a monitor lock, in ${op.lock}'s entry set. It can't continue until ${l.owner} leaves.`, { focus: [`thread-${op.th}`, `lock-${op.lock}`] });
          }
          break;
        }
        case "unlock": {
          const t = th(op.th);
          mustRun(t, `leave synchronized (${op.lock})`);
          const l = lock(op.lock);
          if (l.owner !== op.th) throw new InputError(`${op.th} doesn't own ${op.lock}.`);
          t.holds = t.holds.filter((x) => x !== op.lock);
          const next = handOff(l);
          tr.emit(
            `${op.th} leaves ${op.lock}`,
            `${op.th} exits the synchronized block and releases ${op.lock}.${next ? ` ${next} was waiting in the entry set, so it acquires the monitor and moves from BLOCKED to RUNNABLE.` : " Nobody is waiting for it."}`,
            { focus: [`lock-${op.lock}`, ...(next ? [`thread-${next}`] : [])] },
          );
          break;
        }
        case "wait": {
          const t = th(op.th);
          mustRun(t, "call wait()");
          const l = lock(op.lock);
          if (l.owner !== op.th) {
            s.error = "IllegalMonitorStateException";
            tr.emit(`${op.lock}.wait() → IllegalMonitorStateException`, `${op.th} doesn't own ${op.lock}'s monitor. wait() may only be called inside synchronized (${op.lock}), otherwise Java throws IllegalMonitorStateException.`);
            break;
          }
          t.holds = t.holds.filter((x) => x !== op.lock);
          l.waitSet.push(op.th);
          set(t, "WAITING", `in ${op.lock}.wait(), waiting for notify()`);
          const next = handOff(l);
          tr.emit(`${op.th} → WAITING (${op.lock}.wait())`, `wait() does two things atomically: it releases ${op.lock}'s monitor, and it puts ${op.th} into ${op.lock}'s wait set. The state is WAITING: no timeout, so only notify()/notifyAll() on ${op.lock} or an interrupt can wake it.${next ? ` Releasing the monitor let ${next} enter.` : ""}`, { focus: [`thread-${op.th}`, `lock-${op.lock}`] });
          break;
        }
        case "notify":
        case "notifyAll": {
          const t = th(op.th);
          mustRun(t, `call ${op.t}()`);
          const l = lock(op.lock);
          if (l.owner !== op.th) {
            s.error = "IllegalMonitorStateException";
            tr.emit(`${op.lock}.${op.t}() → IllegalMonitorStateException`, `${op.th} must own ${op.lock}'s monitor to call ${op.t}(). Without synchronized (${op.lock}), Java throws IllegalMonitorStateException.`);
            break;
          }
          const woken = op.t === "notify" ? l.waitSet.splice(0, 1) : l.waitSet.splice(0);
          for (const w of woken) {
            l.entrySet.push(w);
            set(th(w), "BLOCKED", `notified; waiting to re-acquire ${op.lock} (owned by ${op.th})`);
          }
          tr.emit(
            `${op.th}: ${op.lock}.${op.t}()`,
            woken.length
              ? `${woken.join(", ")} ${woken.length > 1 ? "are" : "is"} moved out of the wait set. But a woken thread must re-acquire ${op.lock} before it can return from wait(), and ${op.th} still owns it. So ${woken.join(", ")} ${woken.length > 1 ? "are" : "is"} now BLOCKED, not RUNNABLE. Many people expect RUNNABLE here.`
              : `Nobody is in ${op.lock}'s wait set, so ${op.t}() does nothing. A notify with no waiter is simply lost; it isn't remembered for later.`,
            { focus: woken.map((w) => `thread-${w}`) },
          );
          break;
        }
        case "sleep": {
          const t = th(op.th);
          mustRun(t, "sleep");
          set(t, "TIMED_WAITING", "in Thread.sleep(…)");
          tr.emit(`${op.th} → TIMED_WAITING (sleep)`, `Thread.sleep(ms) pauses ${op.th} for a fixed time. The state is TIMED_WAITING (waiting with a timeout). Unlike wait(), sleep() does NOT release any monitors it holds${t.holds.length ? `: it still owns ${t.holds.join(", ")}, so other threads stay blocked` : ""}.`, { focus: [`thread-${op.th}`] });
          break;
        }
        case "wakes": {
          const t = th(op.th);
          if (t.state !== "TIMED_WAITING") throw new InputError(`${op.th} isn't sleeping.`);
          set(t, "RUNNABLE", "sleep finished");
          tr.emit(`${op.th} wakes up`, `The sleep time is over, so ${op.th} is RUNNABLE again and continues after the sleep() call.`, { focus: [`thread-${op.th}`] });
          break;
        }
        case "interrupt": {
          const t = th(op.th);
          mustRun(t, "interrupt another thread");
          const u = th(op.other);
          if (u.state === "TIMED_WAITING" || u.state === "WAITING") {
            const waitingOn = s.locks.find((l) => l.waitSet.includes(u.name));
            if (waitingOn) {
              waitingOn.waitSet = waitingOn.waitSet.filter((x) => x !== u.name);
              if (waitingOn.owner) {
                waitingOn.entrySet.push(u.name);
                set(u, "BLOCKED", `interrupted; re-acquiring ${waitingOn.name}`);
              } else {
                waitingOn.owner = u.name;
                u.holds.push(waitingOn.name);
                set(u, "RUNNABLE", "InterruptedException thrown from wait()");
              }
            } else {
              const joining = s.threads.find((x) => x.name === u.name);
              set(joining!, "RUNNABLE", "InterruptedException thrown");
            }
            tr.emit(`${op.th} interrupts ${op.other}`, `interrupt() sets ${op.other}'s interrupt flag. Because ${op.other} was waiting (sleep, wait or join), it wakes up immediately, and that call throws InterruptedException. Interruption is a polite request: the woken code decides what to do; usually it stops.`, { focus: [`thread-${op.other}`] });
          } else {
            tr.emit(`${op.th} interrupts ${op.other}`, `${op.other} isn't waiting (it's ${u.state}), so interrupt() only sets its interrupt flag. Nothing visible happens until ${op.other} checks Thread.interrupted() or calls a method that waits.`);
          }
          break;
        }
        case "join": {
          const t = th(op.th);
          mustRun(t, "call join()");
          const u = th(op.other);
          if (u.state === "TERMINATED") {
            tr.emit(`${op.th}.join(${op.other}) returns at once`, `${op.other} has already finished, so join() returns immediately and ${op.th} stays RUNNABLE.`);
          } else {
            set(t, "WAITING", `in ${op.other}.join(), waiting for it to finish`);
            tr.emit(`${op.th} → WAITING (join)`, `join() waits until ${op.other} terminates. With no timeout, ${op.th} is WAITING. It will become RUNNABLE again the moment ${op.other} finishes.`, { focus: [`thread-${op.th}`] });
          }
          break;
        }
        case "end": {
          const t = th(op.th);
          mustRun(t, "finish run()");
          for (const l of s.locks.filter((x) => x.owner === t.name)) handOff(l);
          t.holds = [];
          set(t, "TERMINATED", "run() returned");
          const joiners = s.threads.filter((x) => x.state === "WAITING" && x.reason.startsWith(`in ${op.th}.join()`));
          for (const j of joiners) set(j, "RUNNABLE", `${op.th}.join() returned`);
          if (joiners.length) s.lastTransition = { thread: op.th, from: "RUNNABLE", to: "TERMINATED" };
          tr.emit(`${op.th} → TERMINATED`, `run() returns (or throws), so ${op.th} is TERMINATED. That's final: a terminated thread can never run again.${joiners.length ? ` ${joiners.map((j) => j.name).join(", ")}, waiting in join(), ${joiners.length > 1 ? "are" : "is"} RUNNABLE again.` : ""}`, { focus: [`thread-${op.th}`, ...joiners.map((j) => `thread-${j.name}`)] });
          break;
        }
      }
    } catch (e) {
      if (!(e instanceof InputError)) throw e;
      s.error = e.message;
      tr.emit("Not possible", e.message);
    }
  }
  return tr.steps;
}

export const FIXTURE_PRESET = [
  "new worker",
  "main lock L",
  "start worker",
  "worker lock L            // main owns L → BLOCKED",
  "main unlock L",
  "worker wait L            // releases L → WAITING",
  "main lock L",
  "main notify L            // worker must re-acquire L → BLOCKED",
  "main unlock L",
  "worker unlock L",
  "worker sleep             // → TIMED_WAITING",
  "main interrupt worker",
  "worker end               // → TERMINATED",
  "start worker             // a second start() is illegal",
].join("\n");

export const PRESETS = [
  { name: "Every state, verified on JDK 21", src: FIXTURE_PRESET },
  { name: "join(): waiting for another thread", src: "new worker\nstart worker\nmain join worker\nworker sleep\nworker wakes\nworker end" },
  { name: "Mistake: wait() without the lock", src: "new worker\nstart worker\nworker wait L" },
  { name: "sleep() keeps the lock", src: "new a\nnew b\nstart a\nstart b\na lock L\na sleep\nb lock L\na wakes\na unlock L\nb unlock L\na end\nb end" },
];
