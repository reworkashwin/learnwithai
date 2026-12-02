import java.lang.reflect.Field;
import sun.misc.Unsafe;

/** Does the collector move objects? Read the raw reference stored in an array slot before and after GCs. */
public class ObjectsMove {
    static final class Book { final String title; Book(String t) { title = t; } }

    static final Unsafe U = unsafe();
    static final Object[] SLOT = new Object[1];            // a static array (reachable from a root) holding our Book
    static Object sink;

    /** The raw 32-bit value in SLOT[0]: with compressed oops, an encoded address of the Book. */
    static long rawRef() { return U.getInt(SLOT, (long) Unsafe.ARRAY_OBJECT_BASE_OFFSET) & 0xFFFF_FFFFL; }

    public static void main(String[] args) {
        SLOT[0] = new Book("Dune");
        int hash = System.identityHashCode(SLOT[0]);
        long before = rawRef();
        for (int i = 0; i < 200_000; i++) sink = new byte[256];   // fill the young generation: young GCs run
        long afterYoung = rawRef();
        System.gc();                                               // a full GC
        long afterFull = rawRef();
        System.out.println("moved by the young GCs: " + (before != afterYoung));
        System.out.println("moved by the full GC:   " + (afterYoung != afterFull));
        Book b = (Book) SLOT[0];
        System.out.println("same object: title " + b.title + ", identity hash unchanged " + (hash == System.identityHashCode(b)));
        System.out.printf("raw reference values: %x -> %x -> %x%n", before, afterYoung, afterFull);
    }

    static Unsafe unsafe() {
        try {
            Field f = Unsafe.class.getDeclaredField("theUnsafe");
            f.setAccessible(true);
            return (Unsafe) f.get(null);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xmx64m -Xlog:gc
// @nondeterministic: the raw reference values (encoded addresses) and the GC timings differ on every run
