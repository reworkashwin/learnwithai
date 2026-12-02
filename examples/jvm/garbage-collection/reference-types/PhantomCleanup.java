// @nondeterministic: when references are cleared and enqueued is up to the garbage collector and the Reference Handler thread
import java.lang.ref.PhantomReference;
import java.lang.ref.Reference;
import java.lang.ref.ReferenceQueue;
import java.util.*;

/** Post-mortem cleanup by hand: a PhantomReference subclass remembers which native handle to release. */
public class PhantomCleanup {
    static final Set<Integer> OPEN_HANDLES = new TreeSet<>();          // stands in for operating-system resources

    static final class CoverImage {                                    // a Java object that owns a native handle
        final int handle;
        CoverImage(int handle) { this.handle = handle; OPEN_HANDLES.add(handle); }
    }
    static final class HandleRef extends PhantomReference<CoverImage> {
        final int handle;                                              // a copy of what cleanup needs, never the object itself
        HandleRef(CoverImage image, ReferenceQueue<CoverImage> q) { super(image, q); handle = image.handle; }
    }

    static final ReferenceQueue<CoverImage> QUEUE = new ReferenceQueue<>();
    static final Set<HandleRef> TRACKED = new HashSet<>();             // keeps the reference objects themselves reachable

    public static void main(String[] args) throws Exception {
        CoverImage dune = new CoverImage(1), emma = new CoverImage(2), gita = new CoverImage(3);
        HandleRef duneRef = new HandleRef(dune, QUEUE);
        TRACKED.add(duneRef);
        TRACKED.add(new HandleRef(emma, QUEUE));
        new HandleRef(gita, QUEUE);                                    // the mistake: nobody keeps this reference object
        System.out.println("phantom get() while the image is alive: " + duneRef.get());

        dune = null; emma = null; gita = null;
        System.gc();
        for (Reference<? extends CoverImage> r; (r = QUEUE.remove(500)) != null; ) {
            HandleRef ref = (HandleRef) r;
            System.out.println("dequeued handle " + ref.handle + ", already cleared: " + ref.refersTo(null));
            OPEN_HANDLES.remove(ref.handle);                           // the cleanup action
            TRACKED.remove(ref);
        }
        System.out.println("handles still open: " + OPEN_HANDLES);
    }
}
