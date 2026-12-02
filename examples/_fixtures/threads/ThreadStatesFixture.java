/**
 * Ground truth for the thread-lifecycle visualization: drives a real thread through
 * every Thread.State and prints what getState() reports at each checkpoint.
 * The main thread polls until the state settles, so the output doesn't depend on timing.
 */
public class ThreadStatesFixture {

    static final Object lock = new Object();

    static Thread.State settle(Thread t, Thread.State expected) throws InterruptedException {
        long deadline = System.nanoTime() + 5_000_000_000L;
        while (t.getState() != expected && System.nanoTime() < deadline) Thread.sleep(5);
        return t.getState();
    }

    static void check(String moment, Thread t, Thread.State expected) throws InterruptedException {
        System.out.println(moment + " -> " + settle(t, expected));
    }

    public static void main(String[] args) throws Exception {
        Thread worker = new Thread(() -> {
            synchronized (lock) {                       // 1. blocks: main holds the lock
                try {
                    lock.wait();                        // 2. releases the lock and waits
                } catch (InterruptedException e) { return; }
            }                                           // 3. after notify: must re-acquire the lock
            try {
                Thread.sleep(60_000);                   // 4. timed wait
            } catch (InterruptedException e) {
                // 5. interrupted: falls off the end of run()
            }
        }, "worker");

        check("after new Thread(...)", worker, Thread.State.NEW);

        synchronized (lock) {
            worker.start();
            check("started while main holds the lock", worker, Thread.State.BLOCKED);
        }
        check("main released the lock; worker called lock.wait()", worker, Thread.State.WAITING);

        synchronized (lock) {
            lock.notify();
            check("notified while main still holds the lock", worker, Thread.State.BLOCKED);
        }
        check("worker re-acquired the lock, left it, and called sleep(60000)", worker, Thread.State.TIMED_WAITING);

        worker.interrupt();
        worker.join();
        check("interrupted, run() returned", worker, Thread.State.TERMINATED);

        try {
            worker.start();
        } catch (IllegalThreadStateException e) {
            System.out.println("start() again -> IllegalThreadStateException");
        }
    }
}
