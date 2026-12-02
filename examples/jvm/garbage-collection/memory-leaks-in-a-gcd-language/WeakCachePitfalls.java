// @nondeterministic: when weak references are cleared is up to the garbage collector; System.gc() is only a request
import java.lang.ref.WeakReference;
import java.util.Map;
import java.util.WeakHashMap;

/** Three ways a WeakHashMap "cache" keeps every entry anyway. */
public class WeakCachePitfalls {
    static final class Book {                                   // identity equals/hashCode: the intended kind of key
        final String isbn; Book(String isbn) { this.isbn = isbn; }
    }
    record RenderedPage(Book book, byte[] html) {}               // pitfall 1: the value refers to its key
    record RenderedHtml(String isbn, byte[] html) {}             // the fix: the value doesn't

    static void gc() throws InterruptedException { for (int i = 0; i < 3; i++) { System.gc(); Thread.sleep(20); } }

    public static void main(String[] args) throws Exception {
        Map<Book, RenderedPage> pages = new WeakHashMap<>();
        Map<Book, RenderedHtml> html = new WeakHashMap<>();
        Map<Book, WeakReference<RenderedPage>> wrapped = new WeakHashMap<>();
        for (int i = 0; i < 1_000; i++) {
            Book a = new Book("isbn-" + i), b = new Book("isbn-" + i), c = new Book("isbn-" + i);
            pages.put(a, new RenderedPage(a, new byte[1_000]));
            html.put(b, new RenderedHtml(b.isbn, new byte[1_000]));
            wrapped.put(c, new WeakReference<>(new RenderedPage(c, new byte[1_000])));
        }                                                        // no Book is referenced from outside the maps any more
        gc();
        System.out.println("value refers to its key:     " + pages.size() + " entries left");
        System.out.println("value doesn't refer to key:  " + html.size() + " entries left");
        System.out.println("value wrapped in WeakRef:    " + wrapped.size() + " entries left");

        Map<Object, String> keys = new WeakHashMap<>();
        keys.put("Dune", "string literal (interned)");           // pitfall 2: keys that never become unreachable
        keys.put(42, "Integer from the -128..127 cache");
        keys.put(new String("Emma"), "new String");
        keys.put(Integer.valueOf(4242), "Integer outside the cache");
        gc();
        System.out.println("keys still present: " + keys.values());

        Map<String, String> lookups = new WeakHashMap<>();       // pitfall 3: a "cache" keyed by fresh strings
        lookups.put(new String("isbn-7"), "Dune");
        System.out.println("hit before GC? " + lookups.containsKey("isbn-7"));
        gc();
        System.out.println("hit after GC?  " + lookups.containsKey("isbn-7"));
    }
}
