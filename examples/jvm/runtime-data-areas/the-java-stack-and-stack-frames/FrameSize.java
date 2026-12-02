/** Two recursions in threads with the same stack size: one with a small frame, one with a big frame. */
public class FrameSize {

    static int smallDepth, bigDepth;

    static void small(int n) {                       // 1 int parameter
        smallDepth++;
        small(n + 1);
    }

    static void big(long a, long b, long c, long d) { // 4 long parameters = 8 local-variable slots
        bigDepth++;
        long sum = a + b + c + d;                    // 2 more slots
        big(sum, a, b, c);
    }

    static void runWithStack(Runnable task) throws InterruptedException {
        Runnable guarded = () -> { try { task.run(); } catch (StackOverflowError e) { /* expected */ } };
        Thread t = new Thread(null, guarded, "worker", 512 * 1024);   // ask for a 512 KB stack
        t.start();
        t.join();
    }

    public static void main(String[] args) throws InterruptedException {
        runWithStack(() -> small(0));
        runWithStack(() -> big(0, 0, 0, 0));
        System.out.println("small frames: depth " + smallDepth);
        System.out.println("big frames:   depth " + bigDepth);
        System.out.println("small frames went deeper? " + (smallDepth > bigDepth));
    }
}
// @run-on: 21
// @jvm-flags: -Xint
// @javap: -v -p
// @nondeterministic: the exact depths depend on the JVM build and platform; with the same stack size, the method with the bigger frame always overflows sooner
