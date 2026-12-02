/** Prints nothing itself: the output is HotSpot's own flag table, filtered to the generational flags. */
public class GenerationFlags {
    public static void main(String[] args) {}
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xmx64m -XX:+PrintFlagsFinal
// @stdout-filter: \b(MaxTenuringThreshold|InitialTenuringThreshold|TargetSurvivorRatio|SurvivorRatio|NewRatio|GCCardSizeInBytes|AlwaysTenure|NeverTenure|UseCountedLoopSafepoints|LoopStripMiningIter) 
