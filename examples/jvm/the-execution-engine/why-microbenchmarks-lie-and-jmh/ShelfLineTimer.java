// @run-on: 21
// @javap
// @nondeterministic: Elapsed nanoseconds depend on this machine, its load, and when HotSpot compiles. The sums do not. One run, not a ranking.
// @stdout-filter: ^(n|unused|used|sum)=
// Same line price as the interpreter lesson: (i & 7) * 40. unused throws the
// total away. used returns it so main can print it. The 8_000 calls give
// HotSpot time to compile both methods before the timed trips.
public class ShelfLineTimer {
    static long line(int i) {
        return (long) (i & 7) * 40L;
    }

    static long unused(int n) {
        long start = System.nanoTime();
        for (int i = 0; i < n; i++) {
            long ignored = line(i);
        }
        return System.nanoTime() - start;
    }

    static long[] used(int n) {
        long start = System.nanoTime();
        long sum = 0;
        for (int i = 0; i < n; i++) {
            sum += line(i);
        }
        long elapsed = System.nanoTime() - start;
        return new long[] { elapsed, sum };
    }

    public static void main(String[] args) {
        long sink = 0;
        for (int k = 0; k < 8_000; k++) {
            sink += unused(4_000);
            sink += used(4_000)[1];
        }
        if (sink == 42L) {
            System.out.println("keep");
        }
        for (int n : new int[] { 10_000_000, 20_000_000 }) {
            System.out.println("n=" + n);
            System.out.println("unused=" + unused(n));
            long[] row = used(n);
            System.out.println("used=" + row[0]);
            System.out.println("sum=" + row[1]);
        }
    }
}
