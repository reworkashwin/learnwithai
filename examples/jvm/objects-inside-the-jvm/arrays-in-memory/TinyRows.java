// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
import org.openjdk.jol.info.GraphLayout;

public class TinyRows {
    public static void main(String[] args) {
        int[][] rows = new int[1_000_000][2];   // 1,000,000 rows of 2 ints
        int[] flat = new int[2_000_000];         // the same 2,000,000 ints, row * 2 + col
        GraphLayout r = GraphLayout.parseInstance((Object) rows);
        GraphLayout f = GraphLayout.parseInstance((Object) flat);
        System.out.println("int[1_000_000][2]: " + r.totalCount() + " objects, " + r.totalSize() + " bytes");
        System.out.println("int[2_000_000]   : " + f.totalCount() + " object,  " + f.totalSize() + " bytes");
    }
}
