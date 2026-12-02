import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.List;

/** Fixture for the gc-generational visualization. 500 long-lived Books (more than half a survivor space, less than all of it): the threshold drops to 1 and they are promoted at the 2nd young GC. */
public class DynamicThresholdFixture {
    record Book(String title, byte[] text) {}             // 24 bytes + a 1,016-byte array = 1,040 bytes
    static Object sink;                                   // the latest short-lived Book

    public static void main(String[] args) {
        GarbageCollectorMXBean young = ManagementFactory.getGarbageCollectorMXBeans().get(0);   // Serial: "Copy"
        System.gc();                                      // full GC first: start with an empty young generation
        long start = young.getCollectionCount();
        List<Book> shelf = new ArrayList<>(500);
        for (int i = 0; i < 500; i++) shelf.add(new Book("Keeper", new byte[1000]));
        System.out.println(">> 500 long-lived Books on the shelf: " + 500 * 1040 + " bytes");
        while (young.getCollectionCount() - start < 3) {
            sink = new Book("Temp", new byte[1000]);      // short-lived: garbage as soon as the next one replaces it
        }
        System.out.println(">> young GCs after the shelf was filled: 3; still on the shelf: " + shelf.size());
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xmx64m -Xmn8m -Xlog:gc=info,gc+age=trace,gc+heap=info:stdout:tags
// @stdout-filter: ^>>|gc,age|Tenured:|DefNew:|Pause
// @nondeterministic: the JVM's own small objects (a few KB) appear in the age table too, and pause times vary; the Books' ages and promotions are stable
