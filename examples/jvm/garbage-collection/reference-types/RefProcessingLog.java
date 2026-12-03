// @run-on: 21
// @jvm-flags: -Xms256m -Xmx256m -Xlog:gc,gc+phases+ref=debug:stdout:none
// @stdout-filter: Pause|Reference|Notify|Ref \(ms\)|Total|refs
// @nondeterministic: timings vary, and the JDK's own reference objects add a few to each count
import java.lang.ref.*;
import java.util.*;

/** One full GC with thousands of reference objects: watch HotSpot's reference processing phases in the log. */
public class RefProcessingLog {
    public static void main(String[] args) {
        var queue = new ReferenceQueue<Object>();
        Object inUse = new Object();                                    // a referent that is still strongly reachable
        List<Reference<?>> refs = new ArrayList<>();
        for (int i = 0; i < 1_000; i++) refs.add(new SoftReference<>(new byte[100]));       // fresh, memory plentiful
        for (int i = 0; i < 2_000; i++) refs.add(new WeakReference<>(new byte[100], queue)); // referents unreachable
        for (int i = 0; i < 300; i++) refs.add(new WeakReference<>(inUse, queue));         // referent alive
        for (int i = 0; i < 400; i++) refs.add(new PhantomReference<>(new byte[100], queue));
        System.gc();
        System.out.println("refs created: 1000 soft, 2000 + 300 weak, 400 phantom; inUse still used: " + (inUse != null));
    }
}
