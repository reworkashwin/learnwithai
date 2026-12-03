// @jvm-flags: --finalization=disabled
// @nondeterministic: System.gc() is only a request
/** JDK 18+ (JEP 421): with --finalization=disabled, no finalizer ever runs. */
public class FinalizationDisabled {
    static final class Session {
        @Override @SuppressWarnings("removal")
        protected void finalize() { System.out.println("finalize() ran"); }
    }

    public static void main(String[] args) throws Exception {
        new Session();
        for (int i = 0; i < 5; i++) { System.gc(); Thread.sleep(50); }
        System.out.println("done: finalize() never ran");
    }
}
