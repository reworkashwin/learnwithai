import java.util.ArrayDeque;

/** A "recently viewed" window of 50,000 Books: each Book lives long enough to be promoted, then becomes garbage in old regions. */
public class MixedCollections {
    record Book(String title, byte[] text) {}
    static Object sink;

    public static void main(String[] args) {
        ArrayDeque<Book> recent = new ArrayDeque<>();
        for (int i = 0; i < 1_000_000; i++) {
            recent.addLast(new Book("Book", new byte[1000]));
            if (recent.size() > 50_000) recent.removeFirst();          // ~50 MB live; the oldest entry dies old
            for (int j = 0; j < 4; j++) sink = new byte[1000];         // plus short-lived garbage that dies young
        }
        System.out.println(">> done, " + recent.size() + " Books in the window");
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseG1GC -Xmx256m -Xlog:gc,gc+ergo*=debug,gc+ihop=debug:stdout:tags
// @stdout-filter: ^>>|^\[gc *\] GC\(([0-9]|1[0-9])\)|gc,ergo,ihop *\] GC\(([0-9]|1[0-9])\) (Request|Do not request)|gc,ergo,cset *\] GC\(([0-9]|1[0-9])\) (Finish adding|Marking candidates exhausted|Pruned)|gc,ergo *\] GC\(([0-9]|1[0-9])\) (do not continue mixed|Initiate concurrent|request mixed|continue mixed)|gc,ergo,heap *\] GC\(([0-9]|1[0-9])\) (Expand the heap|Shrink the heap|Attempt heap)
// @nondeterministic: when marking starts and how many mixed collections follow depend on timing; pause times vary
