import javax.tools.ToolProvider;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;

/** Compiles two tiny classes, recompiles only one of them, and runs the other. All with the real javac. */
public class StaleConstant {

    static void compile(Path dir, String file, String source) throws Exception {
        Files.writeString(dir.resolve(file), source);
        int rc = ToolProvider.getSystemJavaCompiler().run(null, null, null,
                "-d", dir.toString(), "-cp", dir.toString(), dir.resolve(file).toString());
        if (rc != 0) throw new IllegalStateException("javac failed");
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("stale");

        compile(dir, "Limits.java", """
                public class Limits {
                    public static final int MAX_CART = 10;              // compile-time constant
                    public static final Integer MAX_WISHLIST = 10;      // NOT a constant (Integer object)
                }""");
        compile(dir, "Cart.java", """
                public class Cart {
                    public static void main(String[] a) {
                        System.out.println("MAX_CART = " + Limits.MAX_CART + ", MAX_WISHLIST = " + Limits.MAX_WISHLIST);
                    }
                }""");
        System.out.println("Version 1 (both compiled):");
        run(dir);

        // The library changes its limits and is recompiled. Cart.class is NOT recompiled.
        compile(dir, "Limits.java", """
                public class Limits {
                    public static final int MAX_CART = 50;
                    public static final Integer MAX_WISHLIST = 50;
                }""");
        System.out.println("Version 2 (only Limits recompiled):");
        run(dir);
    }

    static void run(Path dir) throws Exception {
        try (URLClassLoader loader = new URLClassLoader(new URL[] { dir.toUri().toURL() }, null)) {
            Class.forName("Cart", true, loader).getMethod("main", String[].class).invoke(null, (Object) new String[0]);
        }
    }
}
