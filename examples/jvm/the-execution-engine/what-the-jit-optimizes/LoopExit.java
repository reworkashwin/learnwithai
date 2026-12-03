// @nondeterministic: Compile ids, program counters and timestamps change between runs. The method name, unstable_if, if_icmpge, made not entrant, and the final number are the facts this lesson uses.
// @run-on: 21
// @javap
// @jvm-flags: -XX:-TieredCompilation -Xbatch -XX:+UnlockDiagnosticVMOptions -XX:+TraceDeoptimization -XX:+PrintCompilation
// @stdout-filter: LoopExit::|UNCOMMON TRAP|if_icmpge @|^4000000$
public class LoopExit {
    static int total(int copies) {
        int s = 0;
        for (int i = 0; i < copies; i++) s += 40;
        return s;
    }

    public static void main(String[] args) {
        System.out.println(total(100_000));
    }
}
