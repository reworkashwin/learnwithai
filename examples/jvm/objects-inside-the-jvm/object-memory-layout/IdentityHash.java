// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
// @nondeterministic: identity hash codes come from a pseudo-random generator inside HotSpot and are not guaranteed to repeat on another run, JVM build or machine; the locked mark word holds a thread-stack address, which changes between runs
import org.openjdk.jol.info.ClassLayout;

public class IdentityHash {
    static class Book {
        String title;
        Book(String title) { this.title = title; }
    }

    // A class that overrides hashCode(): it computes its own hash from a field.
    static class Isbn {
        long digits;
        Isbn(long digits) { this.digits = digits; }
        @Override public int hashCode() { return Long.hashCode(digits); }
    }

    static String mark(Object o) {
        // Keep only the mark word line of JOL's table.
        return ClassLayout.parseInstance(o).toPrintable().lines()
                .filter(l -> l.contains("(object header: mark)")).findFirst().orElseThrow().trim();
    }

    public static void main(String[] args) {
        Book dune = new Book("Dune");
        System.out.println("new Book:              " + mark(dune));
        int h = dune.hashCode();                       // Object.hashCode(): the identity hash
        System.out.println("hashCode() = 0x" + Integer.toHexString(h));
        System.out.println("after hashCode():      " + mark(dune));
        System.out.println("hashCode() again same? " + (dune.hashCode() == h));

        Isbn isbn = new Isbn(9780441013593L);
        isbn.hashCode();                               // overridden: computed from digits
        System.out.println("Isbn after hashCode(): " + mark(isbn));
        int id = System.identityHashCode(isbn);        // asks for the identity hash anyway
        System.out.println("identityHashCode = 0x" + Integer.toHexString(id));
        System.out.println("Isbn after identity:   " + mark(isbn));

        Book emma = new Book("Emma");
        synchronized (emma) {
            System.out.println("Book inside sync:      " + mark(emma));
        }
        System.out.println("Book after sync:       " + mark(emma));
    }
}
