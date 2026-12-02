import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.List;

/** A small object graph: Library -> shelves -> books <-> authors. Which objects survive when one link is cut? */
public class ObjectGraph {
    static class Author { final String name; final List<Book> books = new ArrayList<>(); Author(String n) { name = n; } }
    static class Book { final String title; final Author author; Book(String t, Author a) { title = t; author = a; a.books.add(this); } }
    static class Shelf { final List<Book> books = new ArrayList<>(); }
    static class Library { final List<Shelf> shelves = new ArrayList<>(); }

    static Library library = new Library();                // a static field: the start of every path in this program

    static boolean alive(WeakReference<?> probe) { return !probe.refersTo(null); }

    static void gc() { for (int i = 0; i < 3; i++) System.gc(); }

    public static void main(String[] args) {
        Author herbert = new Author("Frank Herbert");
        Shelf sciFi = new Shelf();
        sciFi.books.add(new Book("Dune", herbert));         // Book -> Author and Author -> Book: a cycle
        library.shelves.add(sciFi);

        var shelfProbe = new WeakReference<>(sciFi);          // probes watch objects without keeping them alive
        var bookProbe = new WeakReference<>(sciFi.books.get(0));
        var authorProbe = new WeakReference<>(herbert);
        herbert = null;                                       // drop main's direct references:
        sciFi = null;                                         // now only paths from `library` remain

        gc();
        System.out.println("reachable from library: shelf " + alive(shelfProbe) + ", book " + alive(bookProbe) + ", author " + alive(authorProbe));

        library.shelves.clear();                              // cut one link: library -> shelf
        gc();
        System.out.println("after shelves.clear():  shelf " + alive(shelfProbe) + ", book " + alive(bookProbe) + ", author " + alive(authorProbe));
    }
}
// @run-on: 21
// @nondeterministic: System.gc() is only a request; on HotSpot 21 with G1 it collects in practice, but the specification doesn't promise it
