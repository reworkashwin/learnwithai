/** Prints nothing itself: -XX:+PrintFlagsFinal makes the JVM list its flags, and the filter keeps the collector ones. */
public class CollectorFlags {
    public static void main(String[] args) { }
}
// @run-on: 21
// @jvm-flags: -XX:+PrintFlagsFinal
// @stdout-filter: \b(Use(Serial|Parallel|G1|Z|Shenandoah)GC|MarkSweepDeadRatio|MarkSweepAlwaysCompactCount|G1HeapRegionSize)\b
// @nondeterministic: which collector is chosen and the region size are picked by ergonomics from this machine's CPUs and memory
