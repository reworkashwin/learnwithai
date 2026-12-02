// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
// @nondeterministic: JOL names each root object with its identity hash code ([I@…, [Ljava.lang.Integer;@…), which can differ between runs
import org.openjdk.jol.info.GraphLayout;

public class IntVsInteger {
    public static void main(String[] args) {
        int n = 1_000;
        int[] pageCounts = new int[n];
        Integer[] boxedCounts = new Integer[n];
        Integer[] smallBoxed = new Integer[n];
        for (int i = 0; i < n; i++) {
            pageCounts[i] = 1_000 + i;       // 1000..1999
            boxedCounts[i] = 1_000 + i;      // autoboxing: Integer.valueOf(1000 + i)
            smallBoxed[i] = i % 100;         // only 0..99: values inside the Integer cache
        }
        System.out.println(GraphLayout.parseInstance((Object) pageCounts).toFootprint());
        System.out.println(GraphLayout.parseInstance((Object) boxedCounts).toFootprint());
        System.out.println(GraphLayout.parseInstance((Object) smallBoxed).toFootprint());
        System.out.println("boxedCounts[0] == Integer.valueOf(1000)? " + (boxedCounts[0] == Integer.valueOf(1000)));
        System.out.println("smallBoxed[7] == Integer.valueOf(7)?      " + (smallBoxed[7] == Integer.valueOf(7)));
    }
}
