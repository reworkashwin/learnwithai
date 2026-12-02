// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
// @nondeterministic: JOL names the root object with its identity hash code (java.util.ArrayList@…), which can differ between runs
import java.util.ArrayList;
import java.util.List;
import org.openjdk.jol.info.GraphLayout;

public class MillionPages {
    public static void main(String[] args) {
        int n = 1_000_000;
        int[] primitive = new int[n];
        List<Integer> boxed = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            primitive[i] = 100 + i % 900;   // page counts between 100 and 999
            boxed.add(100 + i % 900);       // same values, autoboxed
        }
        GraphLayout p = GraphLayout.parseInstance((Object) primitive);
        GraphLayout b = GraphLayout.parseInstance(boxed);
        System.out.println("int[]         : " + p.totalCount() + " object(s), " + p.totalSize() + " bytes");
        System.out.println(b.toFootprint());
        System.out.println("List<Integer> : " + b.totalCount() + " object(s), " + b.totalSize() + " bytes");
    }
}
