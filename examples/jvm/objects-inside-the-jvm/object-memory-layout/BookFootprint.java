// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
// @nondeterministic: JOL names the root object with its identity hash code (Book@…), which can differ between runs
import java.util.ArrayList;
import java.util.List;
import org.openjdk.jol.info.ClassLayout;
import org.openjdk.jol.info.GraphLayout;

public class BookFootprint {
    static class Book {
        String title;
        String author;
        int pages;

        Book(String title, String author, int pages) {
            this.title = title;
            this.author = author;
            this.pages = pages;
        }
    }

    public static void main(String[] args) {
        System.out.println(ClassLayout.parseInstance("Dune").toPrintable());
        String latin1 = "Rahul's list";   // every char fits in one byte (Latin-1)
        String utf16 = "Rahul\u2019s list";  // same length, but \u2019 (a curly apostrophe) needs UTF-16
        System.out.println(latin1 + ": " + latin1.length() + " chars, " + GraphLayout.parseInstance(latin1).totalSize() + " bytes with its byte[]");
        System.out.println(utf16 + ": " + utf16.length() + " chars, " + GraphLayout.parseInstance(utf16).totalSize() + " bytes with its byte[]");
        System.out.println();

        Book dune = new Book("Dune", "Frank Herbert", 412);
        System.out.println("Shallow size of one Book: " + ClassLayout.parseInstance(dune).instanceSize() + " bytes");
        System.out.println(GraphLayout.parseInstance(dune).toFootprint());

        List<Book> shelf = new ArrayList<>();
        for (int i = 0; i < 100_000; i++) {
            shelf.add(new Book("Title " + i, "Author " + (i % 1000), 100 + i % 900));
        }
        GraphLayout all = GraphLayout.parseInstance(shelf);
        System.out.println("100,000 books, everything reachable from the list:");
        System.out.println("  objects: " + all.totalCount() + ", bytes: " + all.totalSize());
        System.out.println("  per book: " + all.totalSize() / 100_000 + " bytes");
    }
}
