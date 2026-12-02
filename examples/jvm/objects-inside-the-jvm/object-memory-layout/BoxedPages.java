// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
import org.openjdk.jol.info.ClassLayout;
import org.openjdk.jol.info.GraphLayout;

public class BoxedPages {
    static class Book {          // pages as a primitive
        String title;
        int pages;
        Book(String title, int pages) { this.title = title; this.pages = pages; }
    }

    static class BoxedBook {     // pages as a wrapper object
        String title;
        Integer pages;
        BoxedBook(String title, Integer pages) { this.title = title; this.pages = pages; }
    }

    public static void main(String[] args) {
        System.out.println("Book shallow:      " + ClassLayout.parseClass(Book.class).instanceSize() + " bytes");
        System.out.println("BoxedBook shallow: " + ClassLayout.parseClass(BoxedBook.class).instanceSize() + " bytes");
        Integer pages = 412;   // autoboxing: Integer.valueOf(412), a new object (412 > 127)
        System.out.println("Integer 412:       " + ClassLayout.parseInstance(pages).instanceSize() + " bytes");
        // Everything reachable except the title string (same in both designs):
        System.out.println("Book total minus title:      " + (GraphLayout.parseInstance(new Book("Dune", 412)).totalSize() - GraphLayout.parseInstance("Dune").totalSize()) + " bytes");
        System.out.println("BoxedBook total minus title: " + (GraphLayout.parseInstance(new BoxedBook("Dune", 412)).totalSize() - GraphLayout.parseInstance("Dune").totalSize()) + " bytes");
    }
}
