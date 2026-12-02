import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.List;

/** Fixture for the gc-generational visualization. 100 long-lived Books with MaxTenuringThreshold=3: they age 1, 2, 3 in the survivor spaces and are promoted at the 4th young GC. */
public class TenuringFixture {
    record Book(String title, byte[] text) {}             // 24 bytes + a 1,016-byte array = 1,040 bytes
    static Object sink;                                   // the latest short-lived Book

    public static void main(String[] args) {
        GarbageCollectorMXBean young = ManagementFactory.getGarbageCollectorMXBeans().get(0);   // Serial: "Copy"
        System.gc();                                      // full GC first: start with an empty young generation
        long start = young.getCollectionCount();
        List<Book> shelf = new ArrayList<>(100);
        for (int i = 0; i < 100; i++) shelf.add(new Book("Keeper", new byte[1000]));
        System.out.println(">> 100 long-lived Books on the shelf: " + 100 * 1040 + " bytes");
        while (young.getCollectionCount() - start < 5) {
            sink = new Book("Temp", new byte[1000]);      // short-lived: garbage as soon as the next one replaces it
        }
        System.out.println(">> young GCs after the shelf was filled: 5; still on the shelf: " + shelf.size());
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xmx64m -Xmn8m -XX:MaxTenuringThreshold=3 -Xlog:gc=info,gc+age=trace,gc+heap=info:stdout:tags
// @stdout-filter: ^>>|gc,age|Tenured:|DefNew:|Pause
// @nondeterministic: the JVM's own small objects (a few KB) appear in the age table too, and pause times vary; the Books' ages and promotions are stable
