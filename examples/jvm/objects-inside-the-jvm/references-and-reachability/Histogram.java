import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.List;
import javax.management.ObjectName;

/** The same class histogram `jcmd <pid> GC.class_histogram` prints, requested from inside the program. */
public class Histogram {
    record Book(String title, int pages) {}
    record Review(Book book, String text) {}
    static final List<Review> REVIEWS = new ArrayList<>();   // grows forever: the leak we're looking for

    public static void main(String[] args) throws Exception {
        for (int i = 0; i < 50_000; i++) REVIEWS.add(new Review(new Book("Dune", i), "Great!"));

        String histogram = (String) ManagementFactory.getPlatformMBeanServer().invoke(
                new ObjectName("com.sun.management:type=DiagnosticCommand"),
                "gcClassHistogram", new Object[] {null}, new String[] {String[].class.getName()});
        String[] lines = histogram.split("\n");
        System.out.println(lines[0]);                         // the header
        System.out.println(lines[1]);
        for (String line : lines)
            if (line.contains("Histogram$")) System.out.println(line);   // only Bookshelf's own classes
    }
}
// @run-on: 21
// @nondeterministic: the rank column (#1, #2, ...) depends on how many JDK-internal objects exist at that moment
