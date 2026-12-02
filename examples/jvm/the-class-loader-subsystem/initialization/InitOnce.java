import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;

public class InitOnce {

    static final AtomicInteger initRuns = new AtomicInteger();

    static class PriceTable {
        static final long[] PRICES;
        static {
            initRuns.incrementAndGet();
            sleep(300);                              // slow initialization, e.g. reading a file
            PRICES = new long[] { 499, 899, 1299 };
        }
    }

    static void sleep(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { throw new RuntimeException(e); }
    }

    public static void main(String[] args) throws Exception {
        long[][] seen = new long[8][];
        long[] waitedMs = new long[8];
        Thread[] threads = new Thread[8];
        CountDownLatch go = new CountDownLatch(1);                             // a starting gun for all eight
        for (int i = 0; i < threads.length; i++) {
            int n = i;
            threads[i] = new Thread(() -> {
                try { go.await(); } catch (InterruptedException e) { return; }
                long start = System.nanoTime();
                seen[n] = PriceTable.PRICES;                                   // all race to use PriceTable
                waitedMs[n] = (System.nanoTime() - start) / 1_000_000;
            });
            threads[i].start();
        }
        go.countDown();
        for (Thread t : threads) t.join();

        boolean allSame = true, allComplete = true, allWaited = true;
        for (int i = 0; i < seen.length; i++) {
            long[] s = seen[i];
            allSame &= (s != null && s == seen[0]);
            allComplete &= (s != null && s.length == 3 && s[0] == 499 && s[2] == 1299);
            allWaited &= waitedMs[i] >= 250;          // the static block sleeps 300 ms
        }
        System.out.println("threads that used PriceTable: " + threads.length);
        System.out.println("times the static block ran:  " + initRuns.get());
        System.out.println("every thread waited at least 250 ms: " + allWaited);
        System.out.println("every thread saw the same array: " + allSame);
        System.out.println("...and it was complete (3 prices, 499 to 1299): " + allComplete);
    }
}
// @nondeterministic: the 'waited at least 250 ms' check depends on thread scheduling; a thread released by the latch but scheduled only after the 300 ms initialization finished would wait less, and that line would print false
