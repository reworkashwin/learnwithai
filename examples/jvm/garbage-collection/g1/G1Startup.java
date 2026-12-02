/** Prints nothing itself: the output is G1's start-up report and its pause-time settings. */
public class G1Startup {
    public static void main(String[] args) {}
}
// @run-on: 21
// @jvm-flags: -Xmx256m -Xlog:gc+init:stdout:tags -XX:+PrintFlagsFinal
// @stdout-filter: gc,init.*(Version|Heap Region Size|Heap M|Heap Initial|Parallel Workers|Concurrent Workers|CardTable)|\b(MaxGCPauseMillis|GCPauseIntervalMillis|InitiatingHeapOccupancyPercent|G1UseAdaptiveIHOP|G1ReservePercent|G1MixedGCCountTarget|G1HeapWastePercent|G1MixedGCLiveThresholdPercent|G1NewSizePercent|G1MaxNewSizePercent|UseCountedLoopSafepoints|LoopStripMiningIter) 
