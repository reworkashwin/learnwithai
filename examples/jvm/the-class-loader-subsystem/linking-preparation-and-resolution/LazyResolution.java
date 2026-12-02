public class LazyResolution {

    static class Inventory { static int stock() { return 7; } }
    static class Audit     { static void record() { } }

    public static void main(String[] args) {
        System.out.println(">> main started");
        for (int i = 1; i <= 2; i++) {
            System.out.println(">> loop " + i + ": calling Inventory.stock()");
            int s = Inventory.stock();
            if (s < 0) {
                Audit.record();          // never executed
            }
        }
        System.out.println(">> done");
    }
}
// @run-on: 21
// @jvm-flags: -Xlog:class+resolve=debug:stdout:none
// @stdout-filter: ^(>>|LazyResolution )
// @javap: -c -v -p
