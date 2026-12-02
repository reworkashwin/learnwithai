import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.List;

/**
 * Part 1 is a TOY reference counter written in Java (a teaching model, not how any JVM works):
 * every object counts the references pointing at it, and is "freed" when its count drops to 0.
 * Part 2 asks the real JVM, whose collectors trace from roots, about the same shape of graph.
 */
public class CountingVsTracing {
    // ---------- Part 1: the toy ----------
    static final class Counted {
        final String name;
        int count;
        final List<Counted> refs = new ArrayList<>();
        Counted(String name) { this.name = name; }
    }
    static final List<String> freed = new ArrayList<>();
    static void addRef(Counted from, Counted to) { from.refs.add(to); to.count++; }
    static void release(Counted obj) {                        // one reference to obj went away
        if (--obj.count == 0) {
            freed.add(obj.name);
            for (Counted target : obj.refs) release(target);   // a freed object's own references go away too
        }
    }

    // ---------- Part 2: the real JVM ----------
    static final class Book { final String title; Author author; Book(String t) { title = t; } }
    static final class Author { final String name; final List<Book> books = new ArrayList<>(); Author(String n) { name = n; } }

    public static void main(String[] args) {
        Counted shelf = new Counted("shelf"), dune = new Counted("dune"), herbert = new Counted("herbert");
        shelf.count = 1;                                       // one variable refers to the shelf
        addRef(shelf, dune);                                   // shelf -> dune
        addRef(dune, herbert);                                 // dune -> herbert
        addRef(herbert, dune);                                 // herbert -> dune: a cycle
        release(shelf);                                        // the variable goes away
        System.out.println("toy counter freed: " + freed);
        System.out.println("toy counts left:   dune " + dune.count + ", herbert " + herbert.count + "  (never reach 0: leaked)");

        Book book = new Book("Dune");
        Author author = new Author("Frank Herbert");
        book.author = author;
        author.books.add(book);                                // the same cycle, in real Java objects
        var bookProbe = new WeakReference<>(book);
        var authorProbe = new WeakReference<>(author);
        book = null;
        author = null;                                         // no path from any root any more
        for (int i = 0; i < 3; i++) System.gc();
        System.out.println("real JVM collected the cycle: book " + bookProbe.refersTo(null) + ", author " + authorProbe.refersTo(null));
    }
}
// @run-on: 21
// @nondeterministic: System.gc() is only a request; on HotSpot 21 with G1 it collects in practice, but the specification doesn't promise it
