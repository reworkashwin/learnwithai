import java.lang.ref.WeakReference;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;

/** A worker thread waits in take() between jobs. Is the last job's 20 MB buffer still alive while it waits? */
public class WaitingWorker {
    static volatile WeakReference<byte[]> probe;
    static volatile long sum;

    interface Worker { void run(BlockingQueue<String> queue) throws InterruptedException; }

    static void declaredOutside(BlockingQueue<String> queue) throws InterruptedException {
        byte[] buffer = null;                              // declared before the loop
        while (!queue.take().equals("stop")) {
            buffer = new byte[20_000_000];
            probe = new WeakReference<>(buffer);
            sum += buffer.length;
        }
    }
    static void declaredInside(BlockingQueue<String> queue) throws InterruptedException {
        while (!queue.take().equals("stop")) {
            byte[] buffer = new byte[20_000_000];          // declared inside the loop body
            probe = new WeakReference<>(buffer);
            sum += buffer.length;
        }
    }
    static void nulledAfterUse(BlockingQueue<String> queue) throws InterruptedException {
        byte[] buffer = null;
        while (!queue.take().equals("stop")) {
            buffer = new byte[20_000_000];
            probe = new WeakReference<>(buffer);
            sum += buffer.length;
            buffer = null;                                 // explicitly drop it before waiting again
        }
    }

    static void test(String name, Worker worker) throws Exception {
        BlockingQueue<String> queue = new LinkedBlockingQueue<>();
        probe = null;
        Thread t = new Thread(() -> { try { worker.run(queue); } catch (InterruptedException e) { } });
        t.start();
        queue.put("job");
        while (probe == null) Thread.sleep(10);
        Thread.sleep(200);                                 // the worker is back in take(), waiting
        for (int i = 0; i < 3; i++) System.gc();
        System.out.println(name + ": buffer alive while the worker waits = " + !probe.refersTo(null));
        queue.put("stop");
        t.join();
    }

    public static void main(String[] args) throws Exception {
        test("declared outside the loop", WaitingWorker::declaredOutside);
        test("declared inside the loop ", WaitingWorker::declaredInside);
        test("set to null after use    ", WaitingWorker::nulledAfterUse);
    }
}
// @run-on: 21
// @nondeterministic: System.gc() is only a request, and whether a dead local slot still counts as a root is HotSpot behavior, not a language rule
