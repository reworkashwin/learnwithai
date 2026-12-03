// @run-on: 21
// @jvm-flags: -Xint -XX:+PrintCompilation
// @stdout-filter: HotLoopInterpreted::|^\d+$
// Under -Xint the class's own methods are not compiled, so a line naming
// HotLoopInterpreted does not appear. The number is the loop's result.
public class HotLoopInterpreted {
    static int total(int copies, int price) {
        return copies * price;
    }

    public static void main(String[] args) {
        int s = 0;
        for (int i = 0; i < 200_000; i++) s += total(i & 7, 40);
        System.out.println(s);
    }
}
