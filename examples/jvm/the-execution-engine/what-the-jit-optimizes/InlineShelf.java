// @nondeterministic: Compile ids and timestamps change between runs. The method names, the phrases inline and inline (hot), and the final number are the facts this lesson uses.
// @run-on: 21
// @javap
// @jvm-flags: -XX:+UnlockDiagnosticVMOptions -XX:+PrintCompilation -XX:+PrintInlining
// @stdout-filter: InlineShelf::|^28000000$
public class InlineShelf {
    static int unit(int copies) {
        return copies * 40;
    }

    static int line(int copies) {
        return unit(copies);
    }

    public static void main(String[] args) {
        int s = 0;
        for (int i = 0; i < 200_000; i++) s += line(i & 7);
        System.out.println(s);
    }
}
