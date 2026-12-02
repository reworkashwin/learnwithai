import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.lang.ref.WeakReference;

/** A dead object in the old generation keeps a young object alive through every young GC, until a full GC. */
public class Nepotism {
    static final class Shelf { Object newest; }
    record Book(String title) {}
    static Shelf shelf;
    static Object sink;
    static final GarbageCollectorMXBean YOUNG = ManagementFactory.getGarbageCollectorMXBeans().get(0); // Serial: "Copy"

    static void youngGc() {                               // allocate until exactly one more young collection happened
        long n = YOUNG.getCollectionCount();
        while (YOUNG.getCollectionCount() == n) sink = new byte[1000];
    }

    public static void main(String[] args) {
        shelf = new Shelf();
        System.gc();                                      // full GC: the Shelf moves to the old generation
        Book linked = new Book("Dune");                   // young
        Book loner = new Book("Emma");                    // young, and nobody will point to it
        shelf.newest = linked;                            // an old -> young reference
        WeakReference<Book> linkedWatch = new WeakReference<>(linked), lonerWatch = new WeakReference<>(loner);
        linked = null;
        loner = null;
        shelf = null;                                     // now the Shelf is garbage too, but it sits in the old generation
        youngGc();
        System.out.println("after young GC 1: Dune alive? " + (linkedWatch.get() != null) + ", Emma alive? " + (lonerWatch.get() != null));
        youngGc();
        System.out.println("after young GC 2: Dune alive? " + (linkedWatch.get() != null));
        System.gc();
        System.out.println("after a full GC:  Dune alive? " + (linkedWatch.get() != null));
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xmx64m -Xmn8m
