import java.util.concurrent.CountDownLatch;

public class WhereIsEachThread {

    static final CountDownLatch ready = new CountDownLatch(2);
    static final Object lock = new Object();

    static void packOrders() throws InterruptedException {
        ready.countDown();
        Thread.sleep(10_000);                              // waits inside a native method
    }

    static void printLabels() throws InterruptedException {
        ready.countDown();
        synchronized (lock) { lock.wait(); }               // waits inside another native method
    }

    public static void main(String[] args) throws Exception {
        Thread packer = new Thread(() -> { try { packOrders(); } catch (InterruptedException e) { } }, "packer");
        Thread printer = new Thread(() -> { try { printLabels(); } catch (InterruptedException e) { } }, "printer");
        packer.setDaemon(true); printer.setDaemon(true);
        packer.start(); printer.start();
        ready.await();
        while (packer.getState() != Thread.State.TIMED_WAITING || printer.getState() != Thread.State.WAITING) Thread.onSpinWait();

        for (Thread t : new Thread[] { packer, printer, Thread.currentThread() }) {
            System.out.println(t.getName() + ":");
            for (StackTraceElement f : t.getStackTrace()) {
                if (f.getClassName().startsWith("java.lang.Thread") && f.getMethodName().equals("run")) break;
                System.out.println("    " + f.getClassName() + "." + f.getMethodName()
                        + (f.isNativeMethod() ? "  (native method: no Java line, no bytecode pc)" : "  line " + f.getLineNumber()));
            }
        }
    }
}
// @run-on: 21
