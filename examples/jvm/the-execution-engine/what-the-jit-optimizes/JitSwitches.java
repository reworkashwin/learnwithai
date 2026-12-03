// @run-on: 21
// @jvm-flags: -XX:+PrintFlagsFinal
// @stdout-filter: DoEscapeAnalysis |EliminateAllocations |EliminateLocks |EliminateNestedLocks |LoopUnrollLimit |LoopUnrollMin 
// The spaces keep each flag's own line. EliminateLocks is not a prefix of EliminateNestedLocks.
public class JitSwitches {
    public static void main(String[] args) {
        System.out.println("flags");
    }
}
