// @jvm-flags: -Xmx64m -XX:SoftRefLRUPolicyMSPerMB=0
// @nondeterministic: soft-reference clearing is up to the collector's policy; System.gc() is only a request
import java.lang.ref.SoftReference;

/** The exercise's variant of SoftRefClock: five GCs, and neither reference is ever touched with get(). */
public class SoftRefClockUntouched {
    public static void main(String[] args) throws Exception {
        var idle = new SoftReference<>(new byte[1_000_000]);
        var used = new SoftReference<>(new byte[1_000_000]);   // never used this time
        for (int gc = 1; gc <= 5; gc++) {
            Thread.sleep(10);
            System.gc();
            System.out.printf("after GC %d: idle %s, used %s%n", gc,
                    idle.refersTo(null) ? "cleared" : "kept", used.refersTo(null) ? "cleared" : "kept");
        }
    }
}
