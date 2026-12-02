public class SharedAndPrivate {

    static int visits = 0;                       // one variable per class, in shared heap memory (JLS §17.4.1); HotSpot keeps it in the Class object

    static class Counter { int count; }          // objects live on the heap: shared by every thread that has a reference

    public static void main(String[] args) throws Exception {
        Counter shared = new Counter();

        Runnable work = () -> {
            int local = 0;                        // a local variable: in THIS thread's own stack frame
            for (int i = 0; i < 3; i++) local++;
            synchronized (shared) { shared.count += local; visits++; }
            System.out.println(Thread.currentThread().getName() + ": my local = " + local);
        };
        Thread a = new Thread(work, "thread-A");
        Thread b = new Thread(work, "thread-B");
        a.start(); a.join();
        b.start(); b.join();

        System.out.println("shared heap object count = " + shared.count + " (both threads added to it)");
        System.out.println("static field visits = " + visits);
    }
}
// @run-on: 21
