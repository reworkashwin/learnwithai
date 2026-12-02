import java.lang.ref.PhantomReference;
import java.lang.ref.ReferenceQueue;
import java.lang.ref.SoftReference;
import java.lang.ref.WeakReference;

/** The reachability ladder in one run: the same kind of object, held strongly, softly, weakly and phantomly. */
public class ReferenceLadder {
    static class Book { final String title; Book(String t) { title = t; } }

    public static void main(String[] args) throws Exception {
        Book strong = new Book("Strong");
        var soft = new SoftReference<>(new Book("Soft"));
        var weak = new WeakReference<>(new Book("Weak"));
        var queue = new ReferenceQueue<Book>();
        var phantom = new PhantomReference<>(new Book("Phantom"), queue);

        System.gc();                                          // a GC with plenty of free heap
        System.out.println("strong:  " + strong.title + " (alive)");
        System.out.println("soft:    " + (soft.refersTo(null) ? "cleared" : "still there"));
        System.out.println("weak:    " + (weak.refersTo(null) ? "cleared" : "still there"));
        System.out.println("phantom: enqueued = " + (queue.remove(1000) == phantom));
    }
}
// @run-on: 21
// @jvm-flags: -Xmx64m
// @nondeterministic: when soft references are cleared is up to the collector; System.gc() is only a request
