import java.lang.reflect.Modifier;

public class MissingNative {

    // A native method: declared in Java, implemented in C or C++. It has no body here.
    static native int countPages(String isbn);

    public static void main(String[] args) throws Exception {
        var m = MissingNative.class.getDeclaredMethod("countPages", String.class);
        System.out.println("countPages is native? " + Modifier.isNative(m.getModifiers()));
        try {
            countPages("978-0441013593");          // no native library was loaded, so nothing implements it
        } catch (UnsatisfiedLinkError e) {
            System.out.println("caught: " + e);
        }
    }
}
// @run-on: 21
// @javap
