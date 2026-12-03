// @nondeterministic: Other methods may compile, and compile ids change. This filter keeps lines that name QuietTotal, plus the printed total.
// @run-on: 21
// @jvm-flags: -XX:+PrintCompilation
// @stdout-filter: QuietTotal::|^480$
public class QuietTotal {
    static int total(int copies, int price) {
        return copies * price;
    }

    public static void main(String[] args) {
        System.out.println(total(12, 40));
    }
}
