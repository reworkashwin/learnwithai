// @jvm-flags: -Xmx64m -XX:SoftRefLRUPolicyMSPerMB=0
// @nondeterministic: soft-reference clearing is up to the collector's policy; System.gc() is only a request
import java.lang.ref.SoftReference;

/** With SoftRefLRUPolicyMSPerMB=0, how many GCs does a soft reference survive? */
public class SoftRefClock {
    public static void main(String[] args) throws Exception {
        var idle = new SoftReference<>(new byte[1_000_000]);
        var used = new SoftReference<>(new byte[1_000_000]);
        for (int gc = 1; gc <= 3; gc++) {
            Thread.sleep(10);
            used.get();                                     // touch one of them before every GC
            System.gc();
            System.out.printf("after GC %d: idle %s, used %s%n", gc,
                    idle.refersTo(null) ? "cleared" : "kept", used.refersTo(null) ? "cleared" : "kept");
        }
    }
}
