import java.lang.ref.Reference;
import java.lang.ref.WeakReference;
import java.net.URL;
import java.net.URLClassLoader;
import java.util.concurrent.CountDownLatch;

/** Seven Books, each held in a different way. Which ones does a full GC keep? */
public class WhatIsARoot {
    static final class Book { final String title; Book(String t) { title = t; } }

    /** Loaded a second time by throwaway class loaders: their copies of this static field are separate. */
    public static final class Shelf { public static Object book; }

    static Book onStaticShelf;                                    // a static field of a loaded class
    static final WeakReference<?>[] threadProbes = new WeakReference<?>[2];

    static boolean kept(WeakReference<?> probe) { return !probe.refersTo(null); }
    static void gc() { for (int i = 0; i < 3; i++) System.gc(); }

    /** Puts a new Book into the static field of a fresh copy of Shelf, loaded by a new class loader. */
    static WeakReference<Object> shelveInNewLoader(String title, URLClassLoader loader) throws Exception {
        Class<?> shelf = loader.loadClass("WhatIsARoot$Shelf");
        Object book = new Book(title);
        shelf.getField("book").set(null, book);
        return new WeakReference<>(book);
    }

    public static void main(String[] args) throws Exception {
        Book inMainsFrame = new Book("Dune");                         // 1. a local variable of a running method
        var p1 = new WeakReference<>(inMainsFrame);

        onStaticShelf = new Book("Emma");                             // 2. a static field
        var p2 = new WeakReference<>(onStaticShelf);

        CountDownLatch started = new CountDownLatch(1), release = new CountDownLatch(1);
        Thread reader = new Thread(() -> {                            // 3. a local variable of another live thread
            Book reading = new Book("Ulysses");
            threadProbes[0] = new WeakReference<>(reading);
            started.countDown();
            try { release.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            Reference.reachabilityFence(reading);                     // still used after the wait
        });
        reader.start();
        started.await();

        Thread finished = new Thread(() -> {                          // 4. a local variable of a thread that has ended
            Book borrowed = new Book("Persuasion");
            threadProbes[1] = new WeakReference<>(borrowed);
        });
        finished.start();
        finished.join();

        URL classes = WhatIsARoot.class.getProtectionDomain().getCodeSource().getLocation();
        URLClassLoader keptLoader = new URLClassLoader(new URL[] { classes }, null);
        var p5 = shelveInNewLoader("Middlemarch", keptLoader);        // 5. a static field; its loader is still referenced
        var p6 = shelveInNewLoader("Hamlet", new URLClassLoader(new URL[] { classes }, null));   // 6. ...its loader is not

        Book[] garbageHolder = { new Book("Beloved") };               // 7. only an unreachable array refers to it
        var p7 = new WeakReference<>(garbageHolder[0]);
        garbageHolder = null;

        gc();
        System.out.println("1. local variable in main's frame:             kept " + kept(p1));
        System.out.println("2. static field:                               kept " + kept(p2));
        System.out.println("3. local variable of a waiting thread:         kept " + kept(threadProbes[0]));
        System.out.println("4. local variable of a finished thread:        kept " + kept(threadProbes[1]));
        System.out.println("5. static field, class loader reachable:       kept " + kept(p5));
        System.out.println("6. static field, class loader unreachable:     kept " + kept(p6));
        System.out.println("7. only an unreachable array refers to it:     kept " + kept(p7));

        release.countDown();
        reader.join();
        Reference.reachabilityFence(inMainsFrame);
        Reference.reachabilityFence(keptLoader);
    }
}
// @run-on: 21
// @nondeterministic: System.gc() is only a request; on HotSpot 21 (G1) it runs a full collection that also unloads classes, but the specification doesn't promise it
