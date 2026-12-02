/** Watch G1 count humongous regions as we keep bigger and bigger arrays alive. */
public class HumongousRegions {

    static Object keep1, keep2, keep3, keep4;       // static fields keep the arrays reachable

    static void gc(String what) {
        System.out.println(">> holding: " + what);
        System.gc();                                  // the GC log line reports the region counts
    }

    public static void main(String[] args) {
        keep1 = new byte[256 * 1024];              gc("256 KB");
        keep2 = new byte[600 * 1024];              gc("256 KB + 600 KB");
        keep3 = new byte[3 * 1024 * 1024 - 64];    gc("256 KB + 600 KB + (3 MB - 64 bytes)");
        keep4 = new byte[3 * 1024 * 1024];         gc("256 KB + 600 KB + (3 MB - 64 bytes) + 3 MB");
    }
}
// @run-on: 21
// @jvm-flags: -Xms64m -Xmx64m -Xlog:gc+heap=info:stdout:none
// @stdout-filter: ^(>>|.*Humongous regions)
