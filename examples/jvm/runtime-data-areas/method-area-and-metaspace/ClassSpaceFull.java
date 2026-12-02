import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

public class ClassSpaceFull {

    public static class Plugin { public int version() { return 1; } }

    static final byte[] BYTES;
    static {
        try (InputStream in = ClassSpaceFull.class.getResourceAsStream("ClassSpaceFull$Plugin.class")) {
            BYTES = in.readAllBytes();
        } catch (Exception e) { throw new ExceptionInInitializerError(e); }
    }

    static class OneShotLoader extends ClassLoader {
        OneShotLoader() { super(null); }
        Class<?> define() { return defineClass("ClassSpaceFull$Plugin", BYTES, 0, BYTES.length); }
    }

    public static void main(String[] args) {
        List<Class<?>> kept = new ArrayList<>();
        try {
            while (true) kept.add(new OneShotLoader().define());
        } catch (OutOfMemoryError e) {
            kept = null;
            System.out.println("caught: " + e);
        }
    }
}
// @run-on: 21
// @jvm-flags: -XX:CompressedClassSpaceSize=4m
