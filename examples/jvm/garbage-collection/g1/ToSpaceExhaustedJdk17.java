import java.util.ArrayDeque;

/** The EvacuationFailure workload, compiled for Java 17 and run on JDK 17, to see how older G1 logs name the same event. */
public class ToSpaceExhaustedJdk17 {
    record Book(String title, byte[] text) {}

    public static void main(String[] args) {
        ArrayDeque<Book> recent = new ArrayDeque<>();
        for (int i = 0; i < 200_000; i++) {
            recent.addLast(new Book("Book", new byte[1000]));
            if (recent.size() > 20_000) recent.removeFirst();
        }
    }
}
// @javac-flags: --release 17
// @run-on: 17
// @jvm-flags: -XX:+UseG1GC -Xmx64m -Xlog:gc*:stdout:tags
// @stdout-filter: To-space exhausted|\[gc *\] GC\(\d+\) Pause (Full|Young.*\(Mixed\))
// @nondeterministic: whether and when evacuation fails depends on concurrent marking's timing
