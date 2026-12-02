public class WhoGetsVerified {
    public static void main(String[] args) {
        // Nothing to do: the interesting output is HotSpot's own list of flags, printed at startup.
    }
}
// @jvm-flags: -XX:+UnlockDiagnosticVMOptions -XX:+PrintFlagsFinal
// @stdout-filter: BytecodeVerification
