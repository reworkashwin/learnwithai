// @nondeterministic: the Cleaner's thread runs actions some time after the GC; System.gc() is only a request
import java.lang.ref.Cleaner;
import java.util.Set;
import java.util.concurrent.ConcurrentSkipListSet;

/** The modern replacement for finalize(): one static Cleaner, a state class that doesn't refer to the object. */
public class CleanerDemo {
    static final Set<Integer> OPEN_HANDLES = new ConcurrentSkipListSet<>();
    static final Cleaner CLEANER = Cleaner.create();                   // one per library: each Cleaner owns a thread

    static final class CoverImage implements AutoCloseable {
        private static final class State implements Runnable {        // static: no hidden reference to the CoverImage
            final int handle;
            State(int handle) { this.handle = handle; }
            @Override public void run() {
                OPEN_HANDLES.remove(handle);
                System.out.println("  cleaning action released handle " + handle + " on thread " + Thread.currentThread().getName());
            }
        }
        private final Cleaner.Cleanable cleanable;
        CoverImage(int handle) {
            OPEN_HANDLES.add(handle);
            cleanable = CLEANER.register(this, new State(handle));
        }
        @Override public void close() { cleanable.clean(); }           // explicit, prompt; runs the action at most once
    }

    static final class LeakyCoverImage {
        final int handle;
        LeakyCoverImage(int handle) {
            this.handle = handle;
            OPEN_HANDLES.add(handle);
            CLEANER.register(this, () -> OPEN_HANDLES.remove(this.handle));   // the bug: the lambda captures this
        }
    }

    static void gcAndWait() throws InterruptedException {
        for (int i = 0; i < 20; i++) { System.gc(); Thread.sleep(25); }
    }

    public static void main(String[] args) throws Exception {
        System.out.println("1. try-with-resources:");
        try (var dune = new CoverImage(1)) {
            System.out.println("  using handle 1, open: " + OPEN_HANDLES);
        }
        System.out.println("  after close: " + OPEN_HANDLES);

        System.out.println("2. forgot to close, the object becomes unreachable:");
        new CoverImage(2);
        gcAndWait();
        System.out.println("  after GC: " + OPEN_HANDLES);

        System.out.println("3. a cleaning action that refers to the object:");
        new LeakyCoverImage(3);
        gcAndWait();
        System.out.println("  after GC: " + OPEN_HANDLES);
    }
}
