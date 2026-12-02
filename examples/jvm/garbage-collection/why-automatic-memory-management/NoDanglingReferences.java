import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.util.Arrays;

/** In C, freeing an object through one pointer leaves every other pointer to it dangling. Java has no free(). */
public class NoDanglingReferences {
    static final class Book {
        final String title;
        int stock;
        Book(String title, int stock) { this.title = title; this.stock = stock; }
    }
    static Object sink;                            // keeps the JIT from optimizing the temporary Books away

    static long collections() {
        long n = 0;
        for (GarbageCollectorMXBean gc : ManagementFactory.getGarbageCollectorMXBeans()) n += gc.getCollectionCount();
        return n;
    }

    public static void main(String[] args) {
        Book inCatalog = new Book("Dune", 3);
        Book inCart = inCatalog;                   // two references, one object
        inCatalog = null;                          // the catalog is done with it; in C, this is where free() would go
        long before = collections();
        for (int i = 0; i < 1_000_000; i++) sink = new Book("temp " + i, i);   // lots of short-lived Books
        System.out.println("garbage collections meanwhile: " + (collections() > before ? "at least one" : "none"));
        System.out.println("the cart's Book is intact:     " + inCart.title + ", stock " + inCart.stock);
        int[] fresh = new int[6];                  // reclaimed memory is reused for new objects...
        System.out.println("a brand-new int[6]:            " + Arrays.toString(fresh) + "   (...but never with old contents)");
    }
}
// @run-on: 21
// @jvm-flags: -Xmx32m
