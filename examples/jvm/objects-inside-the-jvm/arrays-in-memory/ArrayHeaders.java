// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
import org.openjdk.jol.info.ClassLayout;

public class ArrayHeaders {
    public static void main(String[] args) {
        System.out.println(ClassLayout.parseInstance(new int[] {412, 474, 188}).toPrintable());
        System.out.println(ClassLayout.parseInstance(new int[0]).toPrintable());
        System.out.println(ClassLayout.parseInstance(new byte[5]).toPrintable());
        System.out.println(ClassLayout.parseInstance(new long[] {9780441013593L}).toPrintable());
        System.out.println(ClassLayout.parseInstance(new String[] {"Dune", "Emma"}).toPrintable());
    }
}
