import java.lang.ref.Reference;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.concurrent.CountDownLatch;

/**
 * Ground truth for the gc-algorithms visualization. Every preset of the simulation, as the same text, is built here
 * as real Java objects: "new Dune 3" creates an object, "Dune -> Herbert" stores a reference in a field,
 * "static/local/thread name -> X" makes X reachable from a static field, a local variable of main, or a local
 * variable of another live thread. Then the real collector runs, and WeakReference probes report what it kept.
 * (Sizes, "collector:", "heap:" and "then new" lines only matter to the simulation's heap layout; they are ignored.)
 */
public class GcFixture {
    static final class Obj {
        final String name;
        final List<Obj> fields = new ArrayList<>();
        Obj(String name) { this.name = name; }
    }

    static final List<Obj> STATICS = new ArrayList<>();          // targets of "static" roots

    static final String[][] PRESETS = {
        {"Mark: a live cycle and a garbage cycle", """
            collector: mark-sweep
            new Library 3
            new Tmp 2
            new Dune 3
            new Emma 2
            new Herbert 2
            new Austen 2
            new Cart 2
            Library -> Dune
            Library -> Cart
            Dune -> Herbert
            Herbert -> Dune
            Emma -> Austen
            Austen -> Emma
            static shelf -> Library
            local cart -> Cart
            """},
        {"Roots of every kind", """
            collector: mark-sweep
            new Library 2
            new Dune 2
            new Emma 2
            new Ulysses 1
            new Tmp 2
            new Hamlet 1
            Library -> Dune
            Tmp -> Hamlet
            static shelf -> Library
            local book -> Emma
            thread reading -> Ulysses
            """},
        {"Mark-sweep: holes and fragmentation", """
            collector: mark-sweep
            heap: 20
            new Library 3
            new Tmp1 2
            new Dune 3
            new Tmp2 2
            new Herbert 2
            new Tmp3 2
            new Cart 2
            new Order 4
            Library -> Dune
            Library -> Cart
            Dune -> Herbert
            Cart -> Order
            static shelf -> Library
            then new Review 4
            """},
        {"Mark-compact: slide, forward, adjust", """
            collector: mark-compact
            heap: 20
            new Library 3
            new Tmp1 2
            new Dune 3
            new Tmp2 2
            new Herbert 2
            new Tmp3 2
            new Cart 2
            new Order 4
            Library -> Dune
            Library -> Cart
            Dune -> Herbert
            Cart -> Order
            static shelf -> Library
            then new Review 4
            """},
        {"Copying: Cheney's breadth-first scan", """
            collector: copying
            heap: 20
            new Library 3
            new Tmp1 2
            new Dune 3
            new Tmp2 2
            new Herbert 2
            new Tmp3 2
            new Cart 2
            new Order 4
            Library -> Dune
            Library -> Cart
            Dune -> Herbert
            Cart -> Order
            static shelf -> Library
            then new Review 4
            """},
        {"Copying: a cycle is copied once", """
            collector: copying
            new Library 3
            new Tmp 2
            new Dune 3
            new Emma 2
            new Herbert 2
            new Austen 2
            new Cart 2
            Library -> Dune
            Library -> Cart
            Dune -> Herbert
            Herbert -> Dune
            Emma -> Austen
            Austen -> Emma
            static shelf -> Library
            local cart -> Cart
            """},
        {"Nothing reachable", """
            collector: copying
            new Tmp1 2
            new Tmp2 3
            new Tmp3 2
            Tmp1 -> Tmp2
            Tmp2 -> Tmp1
            """},
        {"Everything live: compaction moves nothing", """
            collector: mark-compact
            new Library 3
            new Dune 2
            new Cart 2
            Library -> Dune
            Library -> Cart
            static shelf -> Library
            """},
    };

    public static void main(String[] args) throws InterruptedException {
        for (String[] preset : PRESETS) run(preset[0], preset[1]);
    }

    static void run(String name, String text) throws InterruptedException {
        Map<String, WeakReference<Obj>> probes = new LinkedHashMap<>();
        List<Thread> threads = new ArrayList<>();
        CountDownLatch release = new CountDownLatch(1);
        Obj[] locals = build(text, probes, threads, release);    // the only strong paths left are the roots
        for (int i = 0; i < 3; i++) System.gc();
        TreeSet<String> kept = new TreeSet<>(), collected = new TreeSet<>();
        probes.forEach((n, p) -> (p.refersTo(null) ? collected : kept).add(n));
        System.out.println("== " + name);
        for (String line : text.strip().split("\n")) System.out.println("| " + line);
        System.out.println("kept: " + String.join(" ", kept));
        System.out.println("collected: " + String.join(" ", collected));
        Reference.reachabilityFence(locals);                    // main's "local" roots stay live until here
        release.countDown();
        for (Thread t : threads) t.join();
        STATICS.clear();
    }

    static Obj[] build(String text, Map<String, WeakReference<Obj>> probes, List<Thread> threads, CountDownLatch release)
            throws InterruptedException {
        Map<String, Obj> objs = new LinkedHashMap<>();
        List<Obj> locals = new ArrayList<>();
        for (String raw : text.split("\n")) {
            String line = raw.strip();
            String[] w = line.split("\\s+");
            if (line.isEmpty() || line.startsWith("collector:") || line.startsWith("heap:") || line.startsWith("then ")) continue;
            if (w[0].equals("new")) {
                Obj o = new Obj(w[1]);
                objs.put(w[1], o);
                probes.put(w[1], new WeakReference<>(o));
            } else if (w[0].equals("static")) {
                STATICS.add(objs.get(w[3]));
            } else if (w[0].equals("local")) {
                locals.add(objs.get(w[3]));
            } else if (w[0].equals("thread")) {
                Obj[] handOff = { objs.get(w[3]) };
                CountDownLatch holding = new CountDownLatch(1);
                Thread t = new Thread(() -> {
                    Obj mine = handOff[0];                       // now only this thread's frame refers to it
                    handOff[0] = null;
                    holding.countDown();
                    try { release.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                    Reference.reachabilityFence(mine);
                });
                t.start();
                holding.await();
                threads.add(t);
            } else if (w[1].equals("->")) {
                objs.get(w[0]).fields.add(objs.get(w[2]));
            } else {
                throw new IllegalArgumentException(line);
            }
        }
        return locals.toArray(new Obj[0]);
    }
}
// @run-on: 21
// @nondeterministic: System.gc() is only a request; on HotSpot 21 (G1) it runs a full collection, but the specification doesn't promise it
