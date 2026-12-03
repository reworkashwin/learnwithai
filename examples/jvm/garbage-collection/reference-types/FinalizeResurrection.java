// @nondeterministic: when (and whether) the finalizer thread runs is up to the JVM; System.gc() is only a request
import java.lang.ref.WeakReference;

/** Why finalization was deprecated for removal: finalize() can resurrect its object, and it runs at most once. */
public class FinalizeResurrection {
    static Session saved;                                               // where a finalizer "rescues" its object

    static final class Session {
        final String user;
        Session(String user) { this.user = user; }
        @Override @SuppressWarnings("removal")
        protected void finalize() {
            System.out.println("  finalize() runs for " + user + " on thread " + Thread.currentThread().getName());
            saved = this;                                               // resurrection: reachable again
        }
    }

    static void gc() throws InterruptedException { for (int i = 0; i < 5; i++) { System.gc(); Thread.sleep(50); } }

    public static void main(String[] args) throws Exception {
        var probe = new WeakReference<>(new Session("priya"));
        gc();
        System.out.println("after the first GCs:  saved = " + (saved == null ? "null" : saved.user) + ", weak probe cleared: " + probe.refersTo(null));
        saved = null;                                                   // unreachable a second time
        gc();
        System.out.println("after the second GCs: saved = " + saved + " (finalize() is never run twice)");
    }
}
