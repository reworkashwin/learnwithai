// @jvm-flags: -Xmx32m
// @nondeterministic: garbage collection timing is up to the JVM; the printed states were stable in repeated runs
import java.lang.ref.*;
import java.util.*;

/**
 * Ground truth for the reference-types visualization (src/lib/sim/reference-types.ts).
 * Each scenario is a list of operations in the simulation's own syntax; after each one the
 * fixture prints what the program can observe: the variable book, each reference object, the queue.
 */
public class RefTypesFixture {
    static final class Book { final String title; Book(String t) { title = t; } }

    static final String[][] SCENARIOS = {
        {"The ladder under memory pressure", "book = new Book(\"Dune\")", "soft = new SoftReference<>(book, queue)",
            "weak = new WeakReference<>(book, queue)", "phantom = new PhantomReference<>(book, queue)", "System.gc()",
            "book = null", "System.gc()", "memory pressure", "drain queue"},
        {"No soft reference: weak and phantom go together", "book = new Book(\"Dune\")", "weak = new WeakReference<>(book, queue)",
            "phantom = new PhantomReference<>(book, queue)", "book = null", "System.gc()", "drain queue"},
        {"get() makes it strong again", "book = new Book(\"Dune\")", "soft = new SoftReference<>(book, queue)",
            "weak = new WeakReference<>(book, queue)", "book = null", "System.gc()", "book = soft.get()", "memory pressure",
            "book = null", "memory pressure", "drain queue"},
        {"A dropped reference object is never enqueued", "book = new Book(\"Dune\")", "weak = new WeakReference<>(book, queue)",
            "phantom = new PhantomReference<>(book, queue)", "book = phantom.get()", "weak = null", "book = null",
            "System.gc()", "drain queue"},
    };

    Book book;
    final Map<String, Reference<Book>> refs = new LinkedHashMap<>();   // name -> reference object (null = dropped)
    final ReferenceQueue<Book> queue = new ReferenceQueue<>();
    final List<String> delivered = new ArrayList<>();                   // what the queue has handed us, not yet drained

    void run(String op) throws InterruptedException {
        boolean gc = false;
        switch (op) {
            case "book = new Book(\"Dune\")" -> book = new Book("Dune");
            case "book = null" -> book = null;
            case "System.gc()" -> { System.gc(); gc = true; }
            case "memory pressure" -> { pressure(); gc = true; }
            case "drain queue" -> { System.out.println("   drained: " + delivered); delivered.clear(); }
            default -> {
                var m = java.util.regex.Pattern.compile("(\\w+) = new (\\w+)Reference<>\\(book, queue\\)").matcher(op);
                var get = java.util.regex.Pattern.compile("book = (\\w+)\\.get\\(\\)").matcher(op);
                var drop = java.util.regex.Pattern.compile("(\\w+) = null").matcher(op);
                if (m.matches()) refs.put(m.group(1), switch (m.group(2)) {
                    case "Soft" -> new SoftReference<>(book, queue);
                    case "Weak" -> new WeakReference<>(book, queue);
                    default -> new PhantomReference<>(book, queue);
                });
                else if (get.matches()) book = refs.get(get.group(1)).get();
                else if (drop.matches()) refs.put(drop.group(1), null);
                else throw new IllegalArgumentException(op);
            }
        }
        if (gc) for (Reference<? extends Book> r; (r = queue.remove(300)) != null; )   // let the Reference Handler deliver
            for (var e : refs.entrySet()) if (e.getValue() == r) delivered.add(e.getKey());
        Collections.sort(delivered);
        StringBuilder line = new StringBuilder(op + "  ->  book=" + (book == null ? "null" : book.title));
        refs.forEach((name, r) -> line.append(" ").append(name).append("=").append(r == null ? "dropped" : r.refersTo(null) ? "cleared" : "kept"));
        System.out.println(line.append(" queue=").append(delivered));
    }

    static void pressure() {                                             // allocate until the heap is full
        List<byte[]> hog = new ArrayList<>();
        try { while (true) hog.add(new byte[1_000_000]); } catch (OutOfMemoryError e) { hog = null; }
    }

    public static void main(String[] args) throws Exception {
        for (String[] s : SCENARIOS) {
            System.out.println("== " + s[0]);
            RefTypesFixture f = new RefTypesFixture();
            for (String op : Arrays.copyOfRange(s, 1, s.length)) f.run(op);
        }
    }
}
