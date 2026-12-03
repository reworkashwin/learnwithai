// @run-on: 21
// @jvm-flags: -XX:+PrintCompilation
// @nondeterministic: Nanoseconds, compile ids, and the compilation level change between runs. The sums, the method names, and the bytecode sizes on the log lines do not. One run, not a ranking.
// @stdout-filter: ShelfWarmup::|^(before|beforeSum|warmupSum|after|afterSum|after2|after2Sum)=
// One timed batch, then one long loop of the same price method, then two more batches.
public class ShelfWarmup {
    static long price(int copies) {
        long band = copies & 7;
        return band * 40L;
    }

    static long[] batch(int calls) {
        long start = System.nanoTime();
        long sum = 0;
        for (int i = 0; i < calls; i++) {
            sum += price(i);
        }
        return new long[] { System.nanoTime() - start, sum };
    }

    static long warmup(int calls) {
        long sum = 0;
        for (int i = 0; i < calls; i++) {
            sum += price(i);
        }
        return sum;
    }

    public static void main(String[] args) {
        long[] before = batch(2_000);
        long warmupSum = warmup(100_000);
        long[] after = batch(2_000);
        long[] again = batch(2_000);
        System.out.println("before=" + before[0]);
        System.out.println("beforeSum=" + before[1]);
        System.out.println("warmupSum=" + warmupSum);
        System.out.println("after=" + after[0]);
        System.out.println("afterSum=" + after[1]);
        System.out.println("after2=" + again[0]);
        System.out.println("after2Sum=" + again[1]);
    }
}
