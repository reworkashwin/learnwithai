import java.lang.management.ManagementFactory;
import javax.management.ObjectName;

/** Ask HotSpot's Native Memory Tracking where the whole process's memory goes (same as `jcmd <pid> VM.native_memory summary`). */
public class NativeMemorySummary {
    public static void main(String[] args) throws Exception {
        String report = (String) ManagementFactory.getPlatformMBeanServer().invoke(
                new ObjectName("com.sun.management:type=DiagnosticCommand"),
                "vmNativeMemory",
                new Object[] { new String[] { "summary" } },
                new String[] { String[].class.getName() });
        System.out.println(report);
    }
}
// @run-on: 21
// @jvm-flags: -XX:NativeMemoryTracking=summary -Xmx64m
// @stdout-filter: ^-|threads #|\(stack:
// @nondeterministic: the sizes and the number of JVM-internal threads vary between runs, machines and JDK builds
