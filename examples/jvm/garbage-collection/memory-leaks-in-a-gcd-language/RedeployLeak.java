// @run-on: 21
// @nondeterministic: Metaspace figures depend on chunk sizing, and class unloading on when the collector runs
import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.lang.ref.WeakReference;
import java.sql.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.logging.Logger;

/** A tiny "servlet container" that redeploys the Bookshelf app 100 times, three ways. */
public class RedeployLeak {
    /** One loader per deployment, like a web app's loader: the app's own classes come from here, the JDK from the platform loader. */
    static final class AppLoader extends ClassLoader {
        AppLoader(int version) { super("bookshelf-v" + version, ClassLoader.getPlatformClassLoader()); }
        @Override protected Class<?> findClass(String name) throws ClassNotFoundException {
            try (var in = RedeployLeak.class.getResourceAsStream("/" + name + ".class")) {
                if (in == null) throw new ClassNotFoundException(name);
                byte[] bytes = in.readAllBytes();
                return defineClass(name, bytes, 0, bytes.length);
            } catch (IOException e) { throw new ClassNotFoundException(name, e); }
        }
    }

    static final ExecutorService WORKER = Executors.newSingleThreadExecutor();   // the container's long-lived request thread

    static Object deploy(int version, String mode) throws Exception {
        Class<?> app = new AppLoader(version).loadClass("BookshelfApp");
        var constructor = app.getConstructor(String.class);
        constructor.setAccessible(true);                             // BookshelfApp isn't public: it lives in another loader's package
        return constructor.newInstance(mode);
    }

    static void scenario(String mode) throws Exception {
        long unloadedBefore = ManagementFactory.getClassLoadingMXBean().getUnloadedClassCount();
        long metaBefore = metaspaceKb();
        List<WeakReference<ClassLoader>> loaders = new ArrayList<>();
        for (int v = 1; v <= 100; v++) {
            Object app = deploy(v, mode);
            loaders.add(new WeakReference<>(app.getClass().getClassLoader()));
            WORKER.submit((Runnable) app).get();                     // one request, on the container's thread
            ((AutoCloseable) app).close();                           // undeploy
        }
        for (int i = 0; i < 3; i++) { System.gc(); Thread.sleep(50); }
        long alive = loaders.stream().filter(r -> !r.refersTo(null)).count();
        System.out.printf("%-12s old loaders still alive: %3d of 100, classes unloaded: %3d, Metaspace %+5d KB%n",
                mode, alive, ManagementFactory.getClassLoadingMXBean().getUnloadedClassCount() - unloadedBefore, metaspaceKb() - metaBefore);
    }

    static long metaspaceKb() {
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans())
            if (pool.getName().equals("Metaspace")) return pool.getUsage().getUsed() / 1024;
        throw new IllegalStateException();
    }

    public static void main(String[] args) throws Exception {
        ((AutoCloseable) deploy(0, "clean")).close();               // warm-up: load the JDK classes all three scenarios use
        for (String mode : List.of("clean", "driver", "threadlocal", "clean")) scenario(mode);

        Object app = deploy(999, "driver");                          // can the container clean up for the app?
        var getter = app.getClass().getMethod("driver");
        getter.setAccessible(true);
        Driver driver = (Driver) getter.invoke(app);
        try {
            DriverManager.deregisterDriver(driver);
        } catch (SecurityException e) {
            System.out.println("container calling deregisterDriver: " + e);
        }
        WORKER.shutdown();
    }
}

/** The web app. Each deployment's AppLoader defines its own copy of these three classes. */
class BookshelfApp implements Runnable, AutoCloseable {
    static final ThreadLocal<RequestContext> CONTEXT = new ThreadLocal<>();
    final String mode;
    final BookshelfDriver driver = new BookshelfDriver();

    public BookshelfApp(String mode) throws SQLException {
        this.mode = mode;
        if (!mode.equals("threadlocal")) DriverManager.registerDriver(driver);
    }
    public Driver driver() { return driver; }

    @Override public void run() {                                    // handle one request
        CONTEXT.set(new RequestContext());
        try { /* ... render a page ... */ } finally { if (!mode.equals("threadlocal")) CONTEXT.remove(); }
    }
    @Override public void close() throws SQLException {              // the app's own shutdown hook (contextDestroyed)
        if (mode.equals("clean")) DriverManager.deregisterDriver(driver);
    }
}

class RequestContext { final byte[] scratch = new byte[1_000]; }

class BookshelfDriver implements Driver {
    public Connection connect(String url, Properties info) { return null; }
    public boolean acceptsURL(String url) { return url.startsWith("jdbc:bookshelf:"); }
    public DriverPropertyInfo[] getPropertyInfo(String url, Properties info) { return new DriverPropertyInfo[0]; }
    public int getMajorVersion() { return 1; }
    public int getMinorVersion() { return 0; }
    public boolean jdbcCompliant() { return false; }
    public Logger getParentLogger() { return Logger.getLogger("bookshelf"); }
}
