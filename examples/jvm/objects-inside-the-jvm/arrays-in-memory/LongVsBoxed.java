// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
// @nondeterministic: JOL names each root object with its identity hash code ([J@…, [Ljava.lang.Long;@…), which can differ between runs
import org.openjdk.jol.info.GraphLayout;

public class LongVsBoxed {
    public static void main(String[] args) {
        long[] isbns = new long[1_000];
        Long[] boxedIsbns = new Long[1_000];
        for (int i = 0; i < 1_000; i++) {
            isbns[i] = 9780441013593L + i;
            boxedIsbns[i] = 9780441013593L + i;   // autoboxing: Long.valueOf(...)
        }
        System.out.println(GraphLayout.parseInstance((Object) isbns).toFootprint());
        System.out.println(GraphLayout.parseInstance((Object) boxedIsbns).toFootprint());
    }
}
