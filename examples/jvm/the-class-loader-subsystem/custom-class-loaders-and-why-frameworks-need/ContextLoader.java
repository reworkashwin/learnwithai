import java.net.URL;
import java.net.URLClassLoader;

public class ContextLoader {

    static String name(ClassLoader l) { return l == null ? "bootstrap" : l.getName(); }

    public static void main(String[] args) throws Exception {
        // Code in java.base (loaded by bootstrap) can't see our classes through its own loader...
        System.out.println("ServiceLoader's own loader: " + name(java.util.ServiceLoader.class.getClassLoader()));
        // ...so it asks the current thread which loader to use.
        System.out.println("main thread's context loader: " + name(Thread.currentThread().getContextClassLoader()));

        // A framework (say, a web container) sets it before calling application code:
        ClassLoader webapp = new URLClassLoader("webapp-shop", new URL[0], ContextLoader.class.getClassLoader());
        Thread worker = new Thread(() -> System.out.println("worker thread's context loader: "
                + name(Thread.currentThread().getContextClassLoader())));
        worker.setContextClassLoader(webapp);
        worker.start();
        worker.join();

        // New threads inherit the context loader of the thread that created them.
        Thread child = new Thread(() -> System.out.println("a thread created by main inherits: "
                + name(Thread.currentThread().getContextClassLoader())));
        child.start();
        child.join();
    }
}
// @run-on: 21
