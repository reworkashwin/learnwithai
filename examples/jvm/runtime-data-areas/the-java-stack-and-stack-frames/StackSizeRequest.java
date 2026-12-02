/** The same recursion in three threads: one with the default stack size (0 = "no request"), two that ask for a size. */
public class StackSizeRequest {

    static int depth;

    static void down(int n) {
        depth++;
        down(n + 1);
    }

    static int depthWithStack(long stackSize) throws InterruptedException {
        depth = 0;
        Runnable task = () -> { try { down(0); } catch (StackOverflowError e) { /* expected */ } };
        Thread t = new Thread(null, task, "worker", stackSize);   // stackSize 0 means "use the default"
        t.start();
        t.join();
        return depth;
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("stackSize 0 (default): depth " + depthWithStack(0));
        System.out.println("stackSize 512 KB:      depth " + depthWithStack(512 * 1024));
        System.out.println("stackSize 2048 KB:     depth " + depthWithStack(2048 * 1024));
    }
}
// @run-on: 21
// @jvm-flags: -Xint
// @nondeterministic: the exact depths depend on the JVM build, platform and default stack size; a 512 KB request always gives a much shallower recursion than 2048 KB
