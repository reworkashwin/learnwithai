// @nondeterministic: Timestamps and compile ids change between runs. The method names and the final number are the facts this lesson uses.
// @run-on: 21
// @javap
// @jvm-flags: -XX:+PrintCompilation
// @stdout-filter: HotLoopMixed::|^28000000$
public class HotLoopMixed {
    static int total(int copies, int price) {
        return copies * price;
    }

    public static void main(String[] args) {
        int s = 0;
        for (int i = 0; i < 200_000; i++) s += total(i & 7, 40);
        System.out.println(s);
    }
}
