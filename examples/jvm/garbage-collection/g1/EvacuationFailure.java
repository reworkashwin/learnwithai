import java.util.ArrayDeque;

/** A tight heap: 64 MB, with Books promoted and dropped faster than marking can keep up. */
public class EvacuationFailure {
    record Book(String title, byte[] text) {}

    public static void main(String[] args) {
        ArrayDeque<Book> recent = new ArrayDeque<>();
        for (int i = 0; i < 200_000; i++) {
            recent.addLast(new Book("Book", new byte[1000]));
            if (recent.size() > 20_000) recent.removeFirst();          // ~20 MB live at any moment
        }
        System.out.println(">> done, " + recent.size() + " Books kept");
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseG1GC -Xmx64m -Xlog:gc:stdout:tags
// @nondeterministic: whether and when evacuation fails depends on concurrent marking's timing
