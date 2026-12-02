// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
// @nondeterministic: the class word holds an encoded address of the Book class's metadata, which can differ between runs and machines
import org.openjdk.jol.info.ClassLayout;

public class BookLayout {
    static class Book {
        String title;
        int pages;

        Book(String title, int pages) {
            this.title = title;
            this.pages = pages;
        }
    }

    public static void main(String[] args) {
        Book dune = new Book("Dune", 412);
        System.out.println(ClassLayout.parseInstance(dune).toPrintable());
        System.out.println(ClassLayout.parseInstance(new Object()).toPrintable());
    }
}
