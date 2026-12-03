// @nondeterministic: The byte counts depend on C2 compiling these methods before the measured loops. The checksum is fixed by the arithmetic.
// @run-on: 21
// @javap
// @stdout-filter: DoEscapeAnalysis
import java.lang.management.ManagementFactory;

public class PointBytes {
    static final class Point {
        final int x, y;
        Point(int x, int y) { this.x = x; this.y = y; }
        int sum() { return x + y; }
    }

    static Point kept;

    static int localSum(int i) {
        Point p = new Point(i & 7, 40);
        return p.sum();
    }

    static int storedSum(int i) {
        Point p = new Point(i & 7, 40);
        kept = p;
        return p.sum();
    }

    static Point returned(int i) {
        return new Point(i & 7, 40);
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            String java = ProcessHandle.current().info().command().orElseThrow();
            String cp = System.getProperty("java.class.path");
            for (String flag : new String[] { "-XX:+DoEscapeAnalysis", "-XX:-DoEscapeAnalysis" }) {
                int code = new ProcessBuilder(java, flag, "-cp", cp, "PointBytes", flag)
                        .inheritIO().start().waitFor();
                if (code != 0) System.exit(code);
            }
            return;
        }
        var threads = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
        long checksum = 0;
        for (int i = 0; i < 200_000; i++) checksum += localSum(i);
        for (int i = 0; i < 200_000; i++) checksum += storedSum(i);
        for (int i = 0; i < 200_000; i++) checksum += returned(i).sum();
        long before = threads.getCurrentThreadAllocatedBytes();
        for (int i = 0; i < 1_000_000; i++) checksum += localSum(i);
        long localBytes = threads.getCurrentThreadAllocatedBytes() - before;
        before = threads.getCurrentThreadAllocatedBytes();
        for (int i = 0; i < 100_000; i++) checksum += storedSum(i);
        long storedBytes = threads.getCurrentThreadAllocatedBytes() - before;
        before = threads.getCurrentThreadAllocatedBytes();
        for (int i = 0; i < 100_000; i++) checksum += returned(i).sum();
        long returnedBytes = threads.getCurrentThreadAllocatedBytes() - before;
        System.out.printf("%s local=%d stored=%d returned=%d checksum=%d%n",
                args[0], localBytes, storedBytes, returnedBytes, checksum);
    }
}
