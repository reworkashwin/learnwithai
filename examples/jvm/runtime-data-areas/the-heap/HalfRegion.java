/** Two arrays at the humongous boundary of a 1 MB G1 region: exactly half a region, and one byte more. */
public class HalfRegion {

    static Object keep1, keep2;                       // static fields keep the arrays reachable

    static void gc(String what) {
        System.out.println(">> holding: " + what);
        System.gc();                                  // the GC log line reports the humongous region count
    }

    public static void main(String[] args) {
        // a byte[] has a 16-byte header here, so 512 KB - 16 bytes of data makes an object of exactly 512 KB
        keep1 = new byte[512 * 1024 - 16];   gc("object of exactly half a region (512 KB)");
        keep2 = new byte[512 * 1024 - 15];   gc("... plus an object one byte of data bigger");
    }
}
// @run-on: 21
// @jvm-flags: -Xms64m -Xmx64m -Xlog:gc+heap=info:stdout:none
// @stdout-filter: ^(>>|.*Humongous regions)
