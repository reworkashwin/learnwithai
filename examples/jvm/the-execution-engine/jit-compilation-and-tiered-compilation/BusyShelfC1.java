// @nondeterministic: Timestamps and compile ids change between runs. The level column should stay at 1 because TieredStopAtLevel is 1.
// @run-on: 21
// @jvm-flags: -XX:+PrintCompilation -XX:TieredStopAtLevel=1
// @stdout-filter: BusyShelfC1::|^28000000$
public class BusyShelfC1 {
    static int total(int copies, int price) {
        return copies * price;
    }

    public static void main(String[] args) {
        int s = 0;
        for (int i = 0; i < 200_000; i++) s += total(i & 7, 40);
        System.out.println(s);
    }
}
