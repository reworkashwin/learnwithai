/**
 * Simulation of OpenJDK 21's java.util.HashMap put/get, ported line by line from
 * java/util/HashMap.java at tag jdk-21.0.11-ga (putVal, resize, treeifyBin, TreeNode.*).
 * Verified against a real JDK run: examples/_fixtures/hashmap (see hashmap.test.ts).
 *
 * Key types: int (Integer), str (String) and key (a custom class with a fixed hashCode,
 * not Comparable). For custom keys inside a tree bin, the JDK breaks ties with
 * System.identityHashCode, which is unpredictable; the simulation uses creation order
 * and marks those steps as a teaching model.
 */
import { InputError, Tracer, clone, type SimulationMeta, type TraceStep } from "./types";

export const meta: SimulationMeta = {
  id: "hashmap",
  title: "Inside java.util.HashMap",
  fidelity: "impl",
  implLabel: "OpenJDK 21",
  fidelityNote: "A line-by-line port of OpenJDK 21's HashMap (put, get, resize, treeify), tested against a real JDK run.",
  verifiedAgainst: "OpenJDK 21.0.11 java.util.HashMap",
};

// ---------- Keys ----------
export type KeyKind = "int" | "str" | "key";
export interface HKey {
  kind: KeyKind;
  text: string; // int: "101", str: "Aa", key: "a#5"
}

export const keyLabel = (k: HKey) => (k.kind === "str" ? `"${k.text}"` : k.text);

export function hashCodeOf(k: HKey): number {
  switch (k.kind) {
    case "int":
      return Number(k.text) | 0;
    case "str": {
      let h = 0;
      for (let i = 0; i < k.text.length; i++) h = (Math.imul(31, h) + k.text.charCodeAt(i)) | 0;
      return h;
    }
    case "key":
      return Number(k.text.slice(k.text.indexOf("#") + 1)) | 0;
  }
}

/** HashMap.hash(): h ^ (h >>> 16), on 32-bit ints. */
export const spread = (h: number) => (h ^ (h >>> 16)) | 0;
const keysEqual = (a: HKey, b: HKey) => a.kind === b.kind && a.text === b.text;
const className = (k: HKey) => (k.kind === "int" ? "java.lang.Integer" : k.kind === "str" ? "java.lang.String" : "Key");
/** comparableClassFor: Integer and String are Comparable to themselves; Key is not. */
const comparableClassFor = (k: HKey): KeyKind | null => (k.kind === "key" ? null : k.kind);
function compareComparables(kc: KeyKind, k: HKey, x: HKey): number {
  if (x.kind !== kc) return 0;
  if (kc === "int") return Math.sign(Number(k.text) - Number(x.text));
  // String.compareTo: compare UTF-16 code units, then length.
  const a = k.text, b = x.text;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a.charCodeAt(i) !== b.charCodeAt(i)) return a.charCodeAt(i) - b.charCodeAt(i);
  return a.length - b.length;
}

// ---------- State ----------
export interface TreeLinks {
  parent: number | null;
  left: number | null;
  right: number | null;
  prev: number | null;
  red: boolean;
}
export interface HNode {
  id: number;
  hash: number;
  key: HKey;
  value: string;
  next: number | null;
  tree: TreeLinks | null; // non-null = HashMap.TreeNode
}
export interface HashMath {
  key: string;
  hashCode: number;
  shifted: number;
  hash: number;
  n: number;
  index: number;
}
export interface HState {
  table: (number | null)[] | null;
  nodes: Record<number, HNode>;
  size: number;
  threshold: number;
  modCount: number;
  op: string;
  math: HashMath | null;
  bucket: number | null;
  results: string[];
}

export type Op = { type: "put"; key: HKey; value: string } | { type: "get"; key: HKey };

const DEFAULT_INITIAL_CAPACITY = 16;
const MAXIMUM_CAPACITY = 1 << 30;
const DEFAULT_LOAD_FACTOR = 0.75;
const TREEIFY_THRESHOLD = 8;
const UNTREEIFY_THRESHOLD = 6;
const MIN_TREEIFY_CAPACITY = 64;

// ---------- Parser ----------
/**
 * One op per line:
 *   put 101 Ashwin        (Integer key)
 *   put "Aa" x            (String key, in quotes)
 *   put a#5 x             (custom key "a" whose hashCode() is 5)
 *   get 117 / get "Aa" / get a#5
 */
export function parseOps(src: string, max = 80): Op[] {
  const ops: Op[] = [];
  src.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("//") || line.startsWith("#")) return;
    const m = line.match(/^(put|get)\s+("([^"]*)"|-?\d+|[A-Za-z_]\w*#-?\d+)(?:\s+(.+))?$/);
    if (!m) throw new InputError(`Line ${i + 1}: write "put <key> <value>" or "get <key>". Keys: 101, "Aa", or a#5.`);
    const [, type, token, str, rest] = m;
    const key: HKey =
      str !== undefined ? { kind: "str", text: str } : /^-?\d+$/.test(token!) ? { kind: "int", text: String(Number(token) | 0) } : { kind: "key", text: token! };
    if (key.kind === "int" && String(Number(token)) !== key.text) throw new InputError(`Line ${i + 1}: ${token} doesn't fit in a Java int.`);
    if (type === "put") {
      if (!rest) throw new InputError(`Line ${i + 1}: put needs a value, e.g. put 101 Ashwin`);
      ops.push({ type: "put", key, value: rest.trim().replace(/^"(.*)"$/, "$1") });
    } else {
      if (rest) throw new InputError(`Line ${i + 1}: get takes only a key.`);
      ops.push({ type: "get", key });
    }
  });
  if (ops.length > max) throw new InputError(`Please use at most ${max} operations.`);
  return ops;
}

// ---------- Simulation ----------
const PUT = { sig: 631, tableCheck: 634, resizeFirst: 635, index: 636, newNode: 637, firstMatch: [640, 641, 642], tree: [643, 644], walk: [646, 647], append: 648, treeifyCheck: [649, 650], chainMatch: [653, 654, 655], replace: [659, 660, 661, 662, 664], modCount: 667, sizeCheck: [668, 669], ret: 671 };

export function run(ops: Op[]): TraceStep<HState>[] {
  const s: HState = { table: null, nodes: {}, size: 0, threshold: 0, modCount: 0, op: "new HashMap<>()", math: null, bucket: null, results: [] };
  let nextId = 1;
  let modelTie = false;
  const tr = new Tracer<HState>(() => clone(s));
  const N = (id: number) => s.nodes[id]!;
  const T = (id: number) => N(id).tree!;
  const fid = () => (modelTie ? ("model" as const) : undefined);

  tr.emit("new HashMap<>()", "The constructor only sets loadFactor = 0.75. There is no bucket array yet: table stays null until the first put (lazy initialization).", { codeLines: [] });

  // ----- resize() -----
  function resize(): (number | null)[] {
    const oldTab = s.table;
    const oldCap = oldTab ? oldTab.length : 0;
    const oldThr = s.threshold;
    let newCap = 0, newThr = 0;
    if (oldCap > 0) {
      if (oldCap >= MAXIMUM_CAPACITY) {
        s.threshold = 2147483647;
        return oldTab!;
      } else if ((newCap = oldCap << 1) < MAXIMUM_CAPACITY && oldCap >= DEFAULT_INITIAL_CAPACITY) newThr = oldThr << 1;
    } else if (oldThr > 0) newCap = oldThr;
    else {
      newCap = DEFAULT_INITIAL_CAPACITY;
      newThr = Math.trunc(DEFAULT_LOAD_FACTOR * DEFAULT_INITIAL_CAPACITY);
    }
    if (newThr === 0) {
      const ft = newCap * DEFAULT_LOAD_FACTOR;
      newThr = newCap < MAXIMUM_CAPACITY && ft < MAXIMUM_CAPACITY ? Math.trunc(ft) : 2147483647;
    }
    s.threshold = newThr;
    const newTab: (number | null)[] = new Array(newCap).fill(null);
    s.table = newTab;
    const moved: string[] = [];
    if (oldTab) {
      for (let j = 0; j < oldCap; ++j) {
        const eId = oldTab[j];
        if (eId == null) continue;
        oldTab[j] = null;
        const e = N(eId);
        if (e.next == null) newTab[e.hash & (newCap - 1)] = eId;
        else if (e.tree) split(newTab, j, oldCap, eId);
        else {
          let loHead: number | null = null, loTail: number | null = null, hiHead: number | null = null, hiTail: number | null = null;
          let cur: number | null = eId;
          do {
            const node: HNode = N(cur!);
            const next: number | null = node.next;
            if ((node.hash & oldCap) === 0) {
              if (loTail == null) loHead = cur;
              else N(loTail).next = cur;
              loTail = cur;
            } else {
              if (hiTail == null) hiHead = cur;
              else N(hiTail).next = cur;
              hiTail = cur;
            }
            cur = next;
          } while (cur != null);
          if (loTail != null) {
            N(loTail).next = null;
            newTab[j] = loHead;
          }
          if (hiTail != null) {
            N(hiTail).next = null;
            newTab[j + oldCap] = hiHead;
          }
        }
      }
      for (let j = 0; j < newCap; j++) {
        for (let id = newTab[j]; id != null; id = N(id).next) {
          const was = N(id).hash & (oldCap - 1);
          if (was !== j) moved.push(`${keyLabel(N(id).key)} ${was}→${j}`);
        }
      }
    }
    lastResize = { oldCap, newCap, moved };
    return newTab;
  }
  let lastResize: { oldCap: number; newCap: number; moved: string[] } | null = null;

  // ----- TreeNode helpers (CLR red-black tree, as in HashMap.TreeNode) -----
  function root(id: number) {
    let r = id;
    for (;;) {
      const p = T(r).parent;
      if (p == null) return r;
      r = p;
    }
  }
  function rotateLeft(rootId: number | null, p: number | null): number | null {
    let r: number | null, pp: number | null, rl: number | null;
    if (p != null && (r = T(p).right) != null) {
      if ((rl = T(p).right = T(r).left) != null) T(rl).parent = p;
      if ((pp = T(r).parent = T(p).parent) == null) T((rootId = r)).red = false;
      else if (T(pp).left === p) T(pp).left = r;
      else T(pp).right = r;
      T(r).left = p;
      T(p).parent = r;
    }
    return rootId;
  }
  function rotateRight(rootId: number | null, p: number | null): number | null {
    let l: number | null, pp: number | null, lr: number | null;
    if (p != null && (l = T(p).left) != null) {
      if ((lr = T(p).left = T(l).right) != null) T(lr).parent = p;
      if ((pp = T(l).parent = T(p).parent) == null) T((rootId = l)).red = false;
      else if (T(pp).right === p) T(pp).right = l;
      else T(pp).left = l;
      T(l).right = p;
      T(p).parent = l;
    }
    return rootId;
  }
  function balanceInsertion(rootId: number, x: number): number {
    T(x).red = true;
    for (let xp: number | null, xpp: number | null, xppl: number | null, xppr: number | null; ; ) {
      if ((xp = T(x).parent) == null) {
        T(x).red = false;
        return x;
      } else if (!T(xp).red || (xpp = T(xp).parent) == null) return rootId;
      if (xp === (xppl = T(xpp).left)) {
        if ((xppr = T(xpp).right) != null && T(xppr).red) {
          T(xppr).red = false;
          T(xp).red = false;
          T(xpp).red = true;
          x = xpp;
        } else {
          if (x === T(xp).right) {
            rootId = rotateLeft(rootId, (x = xp))!;
            xpp = (xp = T(x).parent) == null ? null : T(xp).parent;
          }
          if (xp != null) {
            T(xp).red = false;
            if (xpp != null) {
              T(xpp).red = true;
              rootId = rotateRight(rootId, xpp)!;
            }
          }
        }
      } else {
        if (xppl != null && T(xppl).red) {
          T(xppl).red = false;
          T(xp).red = false;
          T(xpp).red = true;
          x = xpp;
        } else {
          if (x === T(xp).left) {
            rootId = rotateRight(rootId, (x = xp))!;
            xpp = (xp = T(x).parent) == null ? null : T(xp).parent;
          }
          if (xp != null) {
            T(xp).red = false;
            if (xpp != null) {
              T(xpp).red = true;
              rootId = rotateLeft(rootId, xpp)!;
            }
          }
        }
      }
    }
  }
  function moveRootToFront(tab: (number | null)[], rootId: number) {
    const n = tab.length;
    const index = (n - 1) & N(rootId).hash;
    const first = tab[index]!;
    if (rootId !== first) {
      tab[index] = rootId;
      const rp = T(rootId).prev;
      const rn = N(rootId).next;
      if (rn != null) T(rn).prev = rp;
      if (rp != null) N(rp).next = rn;
      if (first != null) T(first).prev = rootId;
      N(rootId).next = first;
      T(rootId).prev = null;
    }
  }
  function tieBreakOrder(a: HNode, b: HNode): number {
    const d = className(a.key) < className(b.key) ? -1 : className(a.key) > className(b.key) ? 1 : 0;
    if (d !== 0) return d;
    modelTie = true; // the JDK compares System.identityHashCode here: unpredictable
    return a.id <= b.id ? -1 : 1;
  }
  function treeify(tab: (number | null)[], head: number) {
    let rootId: number | null = null;
    for (let x: number | null = head, next: number | null; x != null; x = next) {
      next = N(x).next;
      T(x).left = T(x).right = null;
      if (rootId == null) {
        T(x).parent = null;
        T(x).red = false;
        rootId = x;
      } else {
        const k = N(x).key, h = N(x).hash;
        let kc: KeyKind | null | undefined;
        for (let p = rootId; ; ) {
          let dir: number;
          const ph = N(p).hash;
          const pk = N(p).key;
          if (ph > h) dir = -1;
          else if (ph < h) dir = 1;
          else if ((kc === undefined && (kc = comparableClassFor(k)) == null) || kc == null || (dir = compareComparables(kc, k, pk)) === 0)
            dir = tieBreakOrder(N(x), N(p));
          const xp = p;
          const child = dir <= 0 ? T(p).left : T(p).right;
          if (child == null) {
            T(x).parent = xp;
            if (dir <= 0) T(xp).left = x;
            else T(xp).right = x;
            rootId = balanceInsertion(rootId, x);
            break;
          }
          p = child;
        }
      }
    }
    moveRootToFront(tab, rootId!);
  }
  function untreeify(head: number): number {
    for (let q: number | null = head; q != null; q = N(q).next) N(q).tree = null;
    return head;
  }
  function find(start: number | null, h: number, k: HKey, kcIn: KeyKind | null | undefined): number | null {
    let p = start;
    let kc = kcIn;
    do {
      const pn = N(p!);
      const pl = T(p!).left, pr = T(p!).right;
      let dir: number;
      if (pn.hash > h) p = pl;
      else if (pn.hash < h) p = pr;
      else if (keysEqual(pn.key, k)) return p;
      else if (pl == null) p = pr;
      else if (pr == null) p = pl;
      else if ((kc != null || (kc = comparableClassFor(k)) != null) && (dir = compareComparables(kc, k, pn.key)) !== 0) p = dir < 0 ? pl : pr;
      else {
        const q = find(pr, h, k, kc);
        if (q != null) return q;
        p = pl;
      }
    } while (p != null);
    return null;
  }
  function putTreeVal(tab: (number | null)[], first: number, h: number, k: HKey, v: string): number | null {
    let kc: KeyKind | null | undefined;
    let searched = false;
    const rootId = T(first).parent != null ? root(first) : first;
    const path: string[] = [];
    for (let p = rootId; ; ) {
      let dir = 0;
      const pn = N(p);
      if (pn.hash > h) dir = -1;
      else if (pn.hash < h) dir = 1;
      else if (keysEqual(pn.key, k)) {
        path.push(`${keyLabel(pn.key)}: same key`);
        lastTreePath = path;
        return p;
      } else if ((kc === undefined && (kc = comparableClassFor(k)) == null) || kc == null || (dir = compareComparables(kc, k, pn.key)) === 0) {
        if (!searched) {
          searched = true;
          let q: number | null;
          const l = T(p).left, r = T(p).right;
          if ((l != null && (q = find(l, h, k, kc)) != null) || (r != null && (q = find(r, h, k, kc)) != null)) {
            lastTreePath = path;
            return q;
          }
        }
        dir = tieBreakOrder({ ...pn, key: k, id: nextId } as HNode, pn);
      }
      path.push(`${keyLabel(pn.key)}: go ${dir <= 0 ? "left" : "right"}`);
      const xp = p;
      const child = dir <= 0 ? T(p).left : T(p).right;
      if (child == null) {
        const xpn = N(xp).next;
        const x = nextId++;
        s.nodes[x] = { id: x, hash: h, key: k, value: v, next: xpn, tree: { parent: xp, left: null, right: null, prev: xp, red: false } };
        if (dir <= 0) T(xp).left = x;
        else T(xp).right = x;
        N(xp).next = x;
        if (xpn != null) T(xpn).prev = x;
        moveRootToFront(tab, balanceInsertion(rootId, x));
        lastTreePath = path;
        lastNew = x;
        return null;
      }
      p = child;
    }
  }
  let lastTreePath: string[] = [];
  let lastNew: number | null = null;
  function split(tab: (number | null)[], index: number, bit: number, b: number) {
    let loHead: number | null = null, loTail: number | null = null, hiHead: number | null = null, hiTail: number | null = null;
    let lc = 0, hc = 0;
    for (let e: number | null = b, next: number | null; e != null; e = next) {
      next = N(e).next;
      N(e).next = null;
      if ((N(e).hash & bit) === 0) {
        if ((T(e).prev = loTail) == null) loHead = e;
        else N(loTail!).next = e;
        loTail = e;
        ++lc;
      } else {
        if ((T(e).prev = hiTail) == null) hiHead = e;
        else N(hiTail!).next = e;
        hiTail = e;
        ++hc;
      }
    }
    if (loHead != null) {
      if (lc <= UNTREEIFY_THRESHOLD) tab[index] = untreeify(loHead);
      else {
        tab[index] = loHead;
        if (hiHead != null) treeify(tab, loHead);
      }
    }
    if (hiHead != null) {
      if (hc <= UNTREEIFY_THRESHOLD) tab[index + bit] = untreeify(hiHead);
      else {
        tab[index + bit] = hiHead;
        if (loHead != null) treeify(tab, hiHead);
      }
    }
  }
  function treeifyBin(tab: (number | null)[], hash: number): "resized" | "treeified" {
    const n = tab.length;
    if (n < MIN_TREEIFY_CAPACITY) {
      resize();
      return "resized";
    }
    const index = (n - 1) & hash;
    let prev: number | null = null;
    for (let e = tab[index]; e != null; e = N(e).next) {
      N(e).tree = { parent: null, left: null, right: null, prev, red: false };
      prev = e;
    }
    treeify(tab, tab[index]!);
    return "treeified";
  }

  function math(k: HKey): HashMath {
    const hashCode = hashCodeOf(k);
    const n = s.table?.length ?? DEFAULT_INITIAL_CAPACITY;
    const hash = spread(hashCode);
    return { key: keyLabel(k), hashCode, shifted: hashCode >>> 16, hash, n, index: (n - 1) & hash };
  }
  const nodeFocus = (...ids: (number | null)[]) => ids.filter((i): i is number => i != null).map((i) => `node-${i}`);
  const resizeNarration = () =>
    lastResize && lastResize.oldCap > 0
      ? `resize(): the table doubles from ${lastResize.oldCap} to ${lastResize.newCap} buckets and the threshold becomes ${s.threshold}. Each entry stays at index i or moves to i + ${lastResize.oldCap}, decided by one bit of its hash (hash & ${lastResize.oldCap}).${lastResize.moved.length ? ` Moved: ${lastResize.moved.join(", ")}.` : " No entry had that bit set, so none moved."}`
      : `resize(): no table yet, so it creates one with ${s.table!.length} buckets and threshold = ${s.table!.length} × 0.75 = ${s.threshold}.`;

  // ----- put -----
  function put(k: HKey, value: string) {
    s.op = `put(${keyLabel(k)}, "${value}")`;
    const m = math(k);
    s.math = m;
    s.bucket = null;
    const hash = m.hash;
    tr.emit(
      `${s.op}: hash`,
      `hash(${m.key}): hashCode() is ${m.hashCode}. HashMap spreads it: ${m.hashCode} ^ (${m.hashCode} >>> 16) = ${m.hashCode} ^ ${m.shifted} = ${hash}.`,
      { codeLines: [PUT.sig] },
    );
    let tab = s.table;
    if (tab == null || tab.length === 0) {
      tab = resize();
      s.math = math(k);
      tr.emit(`${s.op}: create table`, `table is null, so putVal calls ${resizeNarration()}`, { codeLines: [PUT.tableCheck, PUT.resizeFirst] });
    }
    const n = tab.length;
    const i = (n - 1) & hash;
    s.bucket = i;
    const p0 = tab[i];
    tr.emit(
      `${s.op}: index ${i}`,
      `index = (n − 1) & hash = ${n - 1} & ${hash} = ${i}. Bucket ${i} is ${p0 == null ? "empty" : `occupied (first node: ${keyLabel(N(p0).key)})`}.`,
      { codeLines: [PUT.index], focus: [`bucket-${i}`] },
    );
    let e: number | null = null;
    if (p0 == null) {
      const id = nextId++;
      s.nodes[id] = { id, hash, key: k, value, next: null, tree: null };
      tab[i] = id;
      tr.emit(`${s.op}: new node`, `The bucket is empty, so a new Node(hash=${hash}, key=${m.key}, value="${value}") becomes its only entry.`, {
        codeLines: [PUT.newNode],
        focus: nodeFocus(id),
      });
    } else {
      const p = N(p0);
      if (p.hash === hash && keysEqual(p.key, k)) {
        e = p0;
        tr.emit(`${s.op}: same key`, `The first node has the same hash (${hash}) and an equal key, so this is an existing key. Its value will be replaced.`, {
          codeLines: PUT.firstMatch,
          focus: nodeFocus(p0),
        });
      } else if (p.tree) {
        modelTie = false;
        e = putTreeVal(tab, p0, hash, k, value);
        tr.emit(
          `${s.op}: tree insert`,
          e != null
            ? `This bucket is a red-black tree. Searching it (${lastTreePath.join(", ")}) finds the key, so its value will be replaced.`
            : `This bucket is a red-black tree, so putTreeVal() walks down it, ordering by hash, then by compareTo() when hashes are equal: ${lastTreePath.join(", ")}. The new node is attached there, the tree is rebalanced (recolor/rotate), and the root is moved to the front of the bucket.`,
          { codeLines: PUT.tree, focus: nodeFocus(e ?? lastNew), fidelity: fid() },
        );
      } else {
        let cur = p0;
        for (let binCount = 0; ; ++binCount) {
          const nx = N(cur).next;
          if (nx == null) {
            const id = nextId++;
            s.nodes[id] = { id, hash, key: k, value, next: null, tree: null };
            N(cur).next = id;
            tr.emit(
              `${s.op}: append`,
              `Reached the end of the chain after ${binCount + 1} node${binCount ? "s" : ""}, so the new node is appended as next of ${keyLabel(N(cur).key)}. This is a collision handled by chaining.`,
              { codeLines: [...PUT.walk, PUT.append], focus: nodeFocus(id) },
            );
            if (binCount >= TREEIFY_THRESHOLD - 1) {
              const what = treeifyBin(tab, hash);
              tab = s.table!;
              if (what === "resized") {
                s.math = math(k);
                s.bucket = s.math.index;
                tr.emit(
                  `${s.op}: treeifyBin → resize`,
                  `The chain now has ${binCount + 2} nodes (more than TREEIFY_THRESHOLD = 8), so treeifyBin() is called. But the table has only ${lastResize!.oldCap} buckets (fewer than MIN_TREEIFY_CAPACITY = 64), so it resizes instead of building a tree: spreading keys over more buckets is the cheaper fix. ${resizeNarration()}`,
                  { codeLines: PUT.treeifyCheck, focus: [`bucket-${s.bucket}`] },
                );
              } else {
                tr.emit(
                  `${s.op}: treeify`,
                  `The chain now has ${binCount + 2} nodes and the table has ${tab.length} buckets (at least 64), so treeifyBin() converts every node into a TreeNode and builds a red-black tree, ordered by hash and then compareTo(). Lookups in this bucket now take O(log n) steps instead of walking a long chain.`,
                  { codeLines: PUT.treeifyCheck, focus: [`bucket-${i}`], fidelity: fid() },
                );
              }
            }
            break;
          }
          const xn = N(nx);
          if (xn.hash === hash && keysEqual(xn.key, k)) {
            e = nx;
            tr.emit(`${s.op}: found in chain`, `Walking the chain, node ${keyLabel(xn.key)} has the same hash and an equal key, so this key already exists.`, {
              codeLines: PUT.chainMatch,
              focus: nodeFocus(nx),
            });
            break;
          }
          cur = nx;
        }
        if (e == null && N(p0).hash !== hash) {
          /* nothing: narration of the first comparison is folded into the append step */
        }
      }
      if (e != null) {
        const old = N(e).value;
        N(e).value = value;
        s.results.push(`put → "${old}"`);
        tr.emit(
          `${s.op}: replace, return "${old}"`,
          `Existing key: the old value "${old}" is replaced by "${value}" and returned. size stays ${s.size} and modCount stays ${s.modCount}: replacing a value isn't a structural change.`,
          { codeLines: PUT.replace, focus: nodeFocus(e) },
        );
        return;
      }
    }
    ++s.modCount;
    const grow = ++s.size > s.threshold;
    if (grow) {
      resize();
      s.math = math(k);
      s.bucket = s.math.index;
      tr.emit(`${s.op}: size ${s.size} > ${s.threshold / 2} → resize`, `A new entry was added: modCount = ${s.modCount}, size = ${s.size}, which is more than the old threshold. ${resizeNarration()}`, {
        codeLines: [PUT.modCount, ...PUT.sizeCheck],
      });
    }
    s.results.push("put → null");
    tr.emit(
      `${s.op}: return null`,
      `${grow ? "" : `A new entry was added: modCount = ${s.modCount}, size = ${s.size} (threshold ${s.threshold}, so no resize). `}put returns null because there was no previous value.`,
      { codeLines: grow ? [PUT.ret] : [PUT.modCount, ...PUT.sizeCheck, PUT.ret] },
    );
  }

  // ----- get -----
  function get(k: HKey) {
    s.op = `get(${keyLabel(k)})`;
    const m = math(k);
    s.math = m;
    s.bucket = null;
    tr.emit(`${s.op}: hash`, `get computes the same hash: ${m.hashCode} ^ (${m.hashCode} >>> 16) = ${m.hash}. The same key always gives the same hash, which is why lookups can go straight to one bucket.`);
    const tab = s.table;
    if (tab == null || tab.length === 0) {
      s.results.push("get → null");
      tr.emit(`${s.op}: null`, "There is no table yet, so the map is empty: get returns null.");
      return;
    }
    const i = (tab.length - 1) & m.hash;
    s.bucket = i;
    const first = tab[i];
    if (first == null) {
      s.results.push("get → null");
      tr.emit(`${s.op}: empty bucket → null`, `index = ${tab.length - 1} & ${m.hash} = ${i}. Bucket ${i} is empty, so the key can't be in the map: get returns null without comparing anything.`, {
        focus: [`bucket-${i}`],
      });
      return;
    }
    let found: number | null = null;
    const checked: string[] = [];
    if (N(first).hash === m.hash && keysEqual(N(first).key, k)) found = first;
    else if (N(first).next != null) {
      if (N(first).tree) {
        found = find(T(first).parent != null ? root(first) : first, m.hash, k, null);
        checked.push("searched the red-black tree");
      } else {
        checked.push(keyLabel(N(first).key));
        for (let e = N(first).next; e != null; e = N(e).next) {
          if (N(e).hash === m.hash && keysEqual(N(e).key, k)) {
            found = e;
            break;
          }
          checked.push(keyLabel(N(e).key));
        }
      }
    } else checked.push(keyLabel(N(first).key));
    const v = found != null ? N(found).value : null;
    s.results.push(`get → ${v == null ? "null" : `"${v}"`}`);
    tr.emit(
      `${s.op} → ${v == null ? "null" : `"${v}"`}`,
      found != null
        ? `index = ${i}. ${checked.length ? `Skipped ${checked.join(", ")} (different hash or key), then found` : "The first node is"} ${keyLabel(N(found).key)}: hash and equals() match, so get returns "${v}".`
        : `index = ${i}. Compared ${checked.join(", ")}: none has the same hash and an equal key, so get returns null.`,
      { focus: [`bucket-${i}`, ...nodeFocus(found)] },
    );
  }

  for (const op of ops) {
    if (op.type === "put") put(op.key, op.value);
    else get(op.key);
  }
  return tr.steps;
}

/** Bucket contents in next-order, for rendering and tests. */
export function bucketsOf(st: HState) {
  const out: { index: number; tree: boolean; chain: HNode[] }[] = [];
  st.table?.forEach((head, index) => {
    if (head == null) return;
    const chain: HNode[] = [];
    for (let id: number | null = head; id != null; id = st.nodes[id]!.next) chain.push(st.nodes[id]!);
    out.push({ index, tree: Boolean(st.nodes[head]!.tree), chain });
  });
  return out;
}

export const PRESETS: { name: string; ops: string }[] = [
  {
    name: "The lesson: employees by ID",
    ops: `put 101 Ashwin\nput 102 Rahul\nput 103 Gowtham\nput 102 Rahul K\nput 117 Meera\nget 117\nget 999`,
  },
  { name: "Equal hash codes: \"Aa\" and \"BB\"", ops: `put "Dune" A\nput "Aa" first\nput "BB" second\nget "BB"\nput "Aa" changed` },
  {
    name: "Trigger a resize (13th entry)",
    ops: Array.from({ length: 13 }, (_, i) => `put ${101 + i} E${101 + i}`).join("\n") + "\nput 117 Meera",
  },
  {
    name: "Treeify: 11 colliding Strings",
    ops: ["AaAaAaAa", "AaAaAaBB", "AaAaBBAa", "AaAaBBBB", "AaBBAaAa", "AaBBAaBB", "AaBBBBAa", "AaBBBBBB", "BBAaAaAa", "BBAaAaBB", "BBAaBBAa"]
      .map((k, i) => `put "${k}" v${i + 1}`)
      .join("\n") + `\nget "BBAaAaBB"`,
  },
  { name: "Bad hashCode: every key returns 7", ops: `put a#7 A\nput b#7 B\nput c#7 C\nput d#7 D\nget d#7\nget z#7` },
];
