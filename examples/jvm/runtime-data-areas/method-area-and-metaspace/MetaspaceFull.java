import java.io.InputStream;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.lang.management.MemoryUsage;
import java.util.ArrayList;
import java.util.List;

public class MetaspaceFull {

    public static class Plugin { public int version() { return 1; } }

    static final byte[] BYTES;
    static {
        try (InputStream in = MetaspaceFull.class.getResourceAsStream("MetaspaceFull$Plugin.class")) {
            BYTES = in.readAllBytes();
        } catch (Exception e) { throw new ExceptionInInitializerError(e); }
    }

    /** A fresh loader that defines its own copy of Plugin: every copy is a new class with new metadata. */
    static class OneShotLoader extends ClassLoader {
        OneShotLoader() { super(null); }
        Class<?> define() { return defineClass("MetaspaceFull$Plugin", BYTES, 0, BYTES.length); }
    }

    public static void main(String[] args) {
        MemoryPoolMXBean pool = metaspace();          // looked up before the loop: later there's no room to load its classes
        pool.getUsage();
        List<Class<?>> kept = new ArrayList<>();      // keeping the classes keeps their loaders and metadata alive
        try {
            while (true) kept.add(new OneShotLoader().define());
        } catch (OutOfMemoryError e) {
            int n = kept.size();
            MemoryUsage m = pool.getUsage();   // measured while the classes are still kept
            kept = null;
            System.out.println("caught: " + e);
            System.out.println("classes defined before Metaspace was full: " + n);
            System.out.printf("Metaspace used: %d KB, committed: %d KB (the limit is 32768 KB)%n",
                    m.getUsed() / 1024, m.getCommitted() / 1024);
            System.out.printf("per class: about %.1f KB used, %.1f KB committed%n",
                    m.getUsed() / 1024.0 / n, m.getCommitted() / 1024.0 / n);
        }
    }

    static MemoryPoolMXBean metaspace() {
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans())
            if (pool.getName().equals("Metaspace")) return pool;
        throw new IllegalStateException();
    }
}
// @run-on: 21
// @nondeterministic: the exact count and KB figures depend on how HotSpot sizes its Metaspace chunks
// @jvm-flags: -XX:MaxMetaspaceSize=32m
