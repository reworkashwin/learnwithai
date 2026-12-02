import java.io.InputStream;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.util.ArrayList;
import java.util.List;

public class MetaspaceGrowth {

    public static class Plugin { public int version() { return 1; } }

    static final byte[] BYTES;
    static {
        try (InputStream in = MetaspaceGrowth.class.getResourceAsStream("MetaspaceGrowth$Plugin.class")) {
            BYTES = in.readAllBytes();
        } catch (Exception e) { throw new ExceptionInInitializerError(e); }
    }

    static class OneShotLoader extends ClassLoader {
        OneShotLoader() { super(null); }
        Class<?> define() { return defineClass("MetaspaceGrowth$Plugin", BYTES, 0, BYTES.length); }
    }

    static long usedKb(String poolName) {
        for (MemoryPoolMXBean pool : ManagementFactory.getMemoryPoolMXBeans())
            if (pool.getName().equals(poolName)) return pool.getUsage().getUsed() / 1024;
        throw new IllegalArgumentException(poolName);
    }

    static void show(String moment) {
        System.out.printf("%-34s Metaspace %6d KB   Compressed Class Space %5d KB%n",
                moment, usedKb("Metaspace"), usedKb("Compressed Class Space"));
    }

    public static void main(String[] args) {
        show("at start:");
        List<Class<?>> plugins = new ArrayList<>();
        for (int i = 0; i < 2_000; i++) plugins.add(new OneShotLoader().define());
        show("after defining 2,000 classes:");
        plugins = null;                               // nothing references the loaders or classes any more
        System.gc();                                  // a full GC with G1 also unloads unreachable classes
        show("after dropping them and a GC:");
        System.out.println("classes unloaded: " + ManagementFactory.getClassLoadingMXBean().getUnloadedClassCount());
    }
}
// @run-on: 21
// @nondeterministic: the exact KB figures depend on how HotSpot sizes its Metaspace chunks; the unloaded count can include JDK-internal classes
