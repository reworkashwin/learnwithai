import java.net.URL;
import java.net.URLClassLoader;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** A pool thread shared by two applications: who resets the context class loader? */
public class ContextLoaderPool {

    static String tccl() { return Thread.currentThread().getContextClassLoader().getName(); }

    public static void main(String[] args) throws Exception {
        ClassLoader parent = ContextLoaderPool.class.getClassLoader();
        ClassLoader shop = new URLClassLoader("webapp-shop", new URL[0], parent);
        ExecutorService pool = Executors.newSingleThreadExecutor();          // one shared worker thread

        // The shop's task sets the context loader and forgets to put it back.
        pool.submit(() -> {
            Thread.currentThread().setContextClassLoader(shop);
            System.out.println("shop task runs with:  " + tccl());
        }).get();
        // A later task, on behalf of the admin app, runs on the same thread...
        pool.submit(() -> System.out.println("admin task runs with: " + tccl() + "   <- still the shop's loader")).get();

        pool.shutdown();

        // The fix: set it for the task only, and restore it in finally. (A fresh pool, so the leak above doesn't interfere.)
        ExecutorService pool2 = Executors.newSingleThreadExecutor();
        pool2.submit(() -> {
            Thread t = Thread.currentThread();
            ClassLoader previous = t.getContextClassLoader();
            t.setContextClassLoader(shop);
            try {
                System.out.println("well-behaved task runs with: " + tccl());
            } finally {
                t.setContextClassLoader(previous);
            }
        }).get();
        pool2.submit(() -> System.out.println("next task runs with:  " + tccl() + "   <- restored")).get();
        pool2.shutdown();
    }
}
// @run-on: 21
