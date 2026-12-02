// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true -XX:-UseCompressedClassPointers
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
// @nondeterministic: with uncompressed class pointers the class word is a real 64-bit address of the array class metadata, which can differ between runs
import org.openjdk.jol.info.ClassLayout;

public class ArrayHeadersNoCompressedClassPointers {
    public static void main(String[] args) {
        System.out.println(ClassLayout.parseInstance(new int[] {412, 474, 188}).toPrintable());
        System.out.println(ClassLayout.parseInstance(new int[0]).toPrintable());
        System.out.println(ClassLayout.parseInstance(new byte[5]).toPrintable());
        System.out.println(ClassLayout.parseInstance(new long[] {9780441013593L}).toPrintable());
        System.out.println(ClassLayout.parseInstance(new String[] {"Dune", "Emma"}).toPrintable());
    }
}
