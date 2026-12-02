// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
import org.openjdk.jol.info.GraphLayout;

public class SharedAuthor {
    static class Book {
        String title;
        String author;
        Book(String title, String author) { this.title = title; this.author = author; }
    }

    public static void main(String[] args) {
        String herbert = new String("Frank Herbert".toCharArray());   // one author, with its own byte[]
        Book dune = new Book(new String("Dune".toCharArray()), herbert);
        Book messiah = new Book(new String("Dune Messiah".toCharArray()), herbert);

        System.out.println("reachable from dune:          " + GraphLayout.parseInstance(dune).totalSize() + " bytes");
        System.out.println("reachable from messiah:       " + GraphLayout.parseInstance(messiah).totalSize() + " bytes");
        System.out.println("reachable from both together: " + GraphLayout.parseInstance(dune, messiah).totalSize() + " bytes");
        System.out.println("the shared author:            " + GraphLayout.parseInstance(herbert).totalSize() + " bytes");
        // Check: nothing reachable from dune is shared with the string literals.
        System.out.println("dune + the three literals:    " + GraphLayout.parseInstance(dune, "Dune", "Dune Messiah", "Frank Herbert").totalSize() + " bytes");
        System.out.println("the three literals alone:     " + GraphLayout.parseInstance("Dune", "Dune Messiah", "Frank Herbert").totalSize() + " bytes");
    }
}
