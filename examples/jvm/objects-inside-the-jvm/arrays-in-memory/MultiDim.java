// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
// @nondeterministic: JOL names each root object with its identity hash code ([[I@…), which can differ between runs
import org.openjdk.jol.info.GraphLayout;

public class MultiDim {
    public static void main(String[] args) {
        int[][] grid = new int[3][4];          // 3 shelves, 4 slots each
        int[] flat = new int[3 * 4];           // the same 12 ints in one array
        int[][] jagged = new int[3][];         // rows not created yet
        jagged[0] = new int[1];
        jagged[2] = new int[6];

        System.out.println(GraphLayout.parseInstance((Object) grid).toFootprint());
        System.out.println(GraphLayout.parseInstance((Object) flat).toFootprint());
        System.out.println(GraphLayout.parseInstance((Object) jagged).toFootprint());
        System.out.println("grid[1] is an " + grid[1].getClass().getSimpleName() + " of length " + grid[1].length);
        System.out.println("jagged[1] = " + jagged[1]);
    }
}
