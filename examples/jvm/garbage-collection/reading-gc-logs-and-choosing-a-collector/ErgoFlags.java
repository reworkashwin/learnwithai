/** Does nothing itself: the output is HotSpot's final flag table (-XX:+PrintFlagsFinal), filtered to the GC ergonomics flags. */
public class ErgoFlags {
    public static void main(String[] args) {}
}
// @run-on: 21
// @jvm-flags: -XX:+PrintFlagsFinal
// @stdout-filter: \b(UseSerialGC|UseParallelGC|UseG1GC|UseZGC|ZGenerational|UseShenandoahGC|MaxHeapSize|InitialHeapSize|MinHeapSize|MaxRAM|MaxRAMPercentage|InitialRAMPercentage|MinRAMPercentage|ParallelGCThreads|ConcGCThreads|MaxGCPauseMillis|G1HeapRegionSize|GCTimeRatio|ActiveProcessorCount) 
// @nondeterministic: the {ergonomic} values (heap sizes, thread counts, region size) are computed from this machine's 12 CPUs and 24 GB of RAM; another machine prints different numbers
