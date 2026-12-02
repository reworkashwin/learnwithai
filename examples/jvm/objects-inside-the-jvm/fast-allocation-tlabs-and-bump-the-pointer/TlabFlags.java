/**
 * This program does nothing itself. The interesting output is the JVM's own table of flags,
 * printed at startup by -XX:+PrintFlagsFinal and filtered to the TLAB-related ones
 * (plus the C2 allocation-prefetch flags that decide how much room is reserved at the end of each TLAB).
 */
public class TlabFlags {
    public static void main(String[] args) {
    }
}
// @run-on: 21
// @jvm-flags: -Xmx64m -XX:+PrintFlagsFinal
// @stdout-filter: TLAB|AllocatePrefetch(Distance|StepSize|Lines)|AllocateInstancePrefetchLines
