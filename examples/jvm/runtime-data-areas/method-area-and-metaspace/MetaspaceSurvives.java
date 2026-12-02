import java.io.InputStream;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.util.Map;
import java.util.TreeMap;
import javax.management.NotificationEmitter;
import com.sun.management.GarbageCollectionNotificationInfo;

public class MetaspaceSurvives {

    public static class Plugin { public int version() { return 1; } }

    static final byte[] BYTES;
    static {
        try (InputStream in = MetaspaceSurvives.class.getResourceAsStream("MetaspaceSurvives$Plugin.class")) {
            BYTES = in.readAllBytes();
        } catch (Exception e) { throw new ExceptionInInitializerError(e); }
    }

    static class OneShotLoader extends ClassLoader {
        OneShotLoader() { super(null); }
        Class<?> define() { return defineClass("MetaspaceSurvives$Plugin", BYTES, 0, BYTES.length); }
    }

    public static void main(String[] args) throws Exception {
        Map<String, Integer> gcCauses = new TreeMap<>();   // why each GC ran, reported by the JVM
        for (var gc : ManagementFactory.getGarbageCollectorMXBeans())
            ((NotificationEmitter) gc).addNotificationListener((n, h) -> {
                var info = GarbageCollectionNotificationInfo.from((javax.management.openmbean.CompositeData) n.getUserData());
                synchronized (gcCauses) { gcCauses.merge(info.getGcCause(), 1, Integer::sum); }
            }, null, null);

        MemoryPoolMXBean metaspace = ManagementFactory.getMemoryPoolMXBeans().stream()
                .filter(p -> p.getName().equals("Metaspace")).findFirst().orElseThrow();
        int defined = 0, drops = 0;
        long last = 0;
        for (int i = 0; i < 100_000; i++) {
            new OneShotLoader().define();     // nothing keeps the loader or its class: both can be unloaded
            defined++;
            long used = metaspace.getUsage().getUsed();
            if (used < last) drops++;         // usage went down: a GC unloaded classes
            last = used;
        }
        Thread.sleep(500);                    // GC notifications are delivered on another thread
        long unloaded = ManagementFactory.getClassLoadingMXBean().getUnloadedClassCount();
        System.out.println("defined " + defined + " classes with a 32 MB Metaspace limit");
        System.out.println("classes unloaded along the way: " + unloaded);
        System.out.printf("Metaspace peak used: %d KB, peak committed: %d KB%n",
                metaspace.getPeakUsage().getUsed() / 1024, metaspace.getPeakUsage().getCommitted() / 1024);
        System.out.println("times Metaspace usage dropped: " + drops);
        synchronized (gcCauses) {
            System.out.println("GCs with cause \"Metadata GC Threshold\": " + gcCauses.getOrDefault("Metadata GC Threshold", 0));
        }
    }
}
// @run-on: 21
// @jvm-flags: -XX:MaxMetaspaceSize=32m
// @nondeterministic: the KB figures, the number of drops and the GC counts depend on GC timing and Metaspace chunk sizing
