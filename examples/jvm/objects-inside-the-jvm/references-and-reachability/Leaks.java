import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Three classic leaks in a garbage-collected language, each shown with a probe, then fixed. */
public class Leaks {
    // 1. A listener registered in a long-lived (static) list and never removed.
    interface PriceListener { void priceChanged(String isbn); }
    static final List<PriceListener> LISTENERS = new ArrayList<>();
    static class BookPage {
        final byte[] coverImage = new byte[1_000_000];
        BookPage() { LISTENERS.add(isbn -> refresh()); }      // the lambda captures `this`
        void refresh() {}
    }

    // 2. A non-static inner class: every instance holds a hidden reference to its outer object.
    static final List<Runnable> JOBS = new ArrayList<>();
    static class Report {
        final byte[] rows = new byte[1_000_000];
        class Cleanup implements Runnable { public void run() { rows[0] = 0; } }  // inner, uses Report.this.rows
        static class StaticCleanup implements Runnable { public void run() {} }  // static nested: no outer reference
    }

    // 3. A ThreadLocal value on a pool thread that lives forever.
    static final ThreadLocal<byte[]> BUFFER = new ThreadLocal<>();

    static void gc() { for (int i = 0; i < 3; i++) System.gc(); }
    static String state(WeakReference<?> probe) { gc(); return probe.refersTo(null) ? "collected" : "still reachable (leak)"; }

    public static void main(String[] args) throws Exception {
        var page = new WeakReference<>(new BookPage());       // the page is "closed" at once: nobody uses it any more
        System.out.println("1. closed BookPage, listener still registered: " + state(page));
        LISTENERS.clear();
        System.out.println("   after removing the listener:                " + state(page));

        Report r1 = new Report();
        JOBS.add(r1.new Cleanup());
        var report1 = new WeakReference<>(r1);
        r1 = null;
        System.out.println("2. Report, its inner Cleanup kept in JOBS:     " + state(report1));
        JOBS.clear();
        Report r2 = new Report();
        JOBS.add(new Report.StaticCleanup());
        var report2 = new WeakReference<>(r2);
        r2 = null;
        System.out.println("   with a static nested class instead:          " + state(report2));

        ExecutorService pool = Executors.newFixedThreadPool(1);
        WeakReference<byte[]> buffer = pool.submit(() -> {
            byte[] b = new byte[1_000_000];
            BUFFER.set(b);                                    // the task ends, the pool thread lives on
            return new WeakReference<>(b);
        }).get();
        System.out.println("3. ThreadLocal value after the task finished:  " + state(buffer));
        pool.submit(BUFFER::remove).get();                    // the fix: remove() in the same thread, e.g. in a finally block
        System.out.println("   after BUFFER.remove() on that thread:        " + state(buffer));
        pool.shutdown();
    }
}
// @run-on: 21
// @nondeterministic: System.gc() is only a request; on HotSpot 21 with G1 it collects in practice, but the specification doesn't promise it
