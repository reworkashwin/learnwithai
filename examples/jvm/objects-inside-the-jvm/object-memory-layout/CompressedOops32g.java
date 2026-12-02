// @jvm-flags: -Xmx32g -Xlog:gc+heap+coops=debug
// @stdout-filter: coops|UseCompressed
// @nondeterministic: the heap's start address is chosen when the JVM reserves memory and differs between runs
import com.sun.management.HotSpotDiagnosticMXBean;
import java.lang.management.ManagementFactory;

public class CompressedOops32g {
    public static void main(String[] args) {
        var hotspot = ManagementFactory.getPlatformMXBean(HotSpotDiagnosticMXBean.class);
        for (String flag : new String[] {"UseCompressedOops", "UseCompressedClassPointers"}) {
            var option = hotspot.getVMOption(flag);
            System.out.println(flag + " = " + option.getValue() + " (" + option.getOrigin() + ")");
        }
    }
}
