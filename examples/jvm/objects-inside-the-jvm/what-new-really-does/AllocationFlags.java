/** Prints nothing itself: the JVM's -XX:+PrintFlagsFinal table is filtered to the flags the lesson's HotSpot source reads. */
public class AllocationFlags {
    public static void main(String[] args) {
        new Object();
    }
}
// @jvm-flags: -XX:+PrintFlagsFinal
// @stdout-filter: \s(UseTLAB|ZeroTLAB|RegisterFinalizersAtInit)\s
