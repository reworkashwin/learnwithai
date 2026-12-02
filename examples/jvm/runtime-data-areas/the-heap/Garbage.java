import java.lang.ref.WeakReference;

public class Garbage {
    static class Book { final String title; Book(String t) { title = t; } }

    public static void main(String[] args) {
        Book a = new Book("Dune");
        Book b = a;                                   // a second reference to the SAME heap object
        System.out.println("a == b: " + (a == b) + " (one object, two references)");

        WeakReference<Book> watcher = new WeakReference<>(a);   // lets us watch the object without keeping it alive
        a = null;
        System.gc();
        System.out.println("after a = null and a GC, still reachable through b? " + (watcher.get() != null));

        b = null;                                     // now nothing references it
        for (int i = 0; i < 5 && watcher.get() != null; i++) System.gc();
        System.out.println("after b = null and a GC, collected? " + (watcher.get() == null));
    }
}
// @run-on: 21
// @nondeterministic: System.gc() is only a request; on HotSpot 21 with G1 it collects in practice, but the specification doesn't promise it
