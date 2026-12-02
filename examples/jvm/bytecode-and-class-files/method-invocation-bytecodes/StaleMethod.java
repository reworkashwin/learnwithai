import javax.tools.ToolProvider;
import java.lang.reflect.InvocationTargetException;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;

/** Compiles a caller against version 1 of a library, swaps in version 2, and runs the old caller. Real javac, real JVM. */
public class StaleMethod {

    static void compile(Path dir, String file, String source) throws Exception {
        Files.writeString(dir.resolve(file), source);
        int rc = ToolProvider.getSystemJavaCompiler().run(null, null, null,
                "-d", dir.toString(), "-cp", dir.toString(), dir.resolve(file).toString());
        if (rc != 0) throw new IllegalStateException("javac failed");
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("stale-method");

        // Version 1 of the "logging library": info takes varargs, so its descriptor ends in [Ljava/lang/Object;
        compile(dir, "Log.java", """
                public class Log {
                    public static void info(String msg, Object... args) { System.out.println("v1 info: " + msg); }
                }""");
        compile(dir, "Checkout.java", """
                public class Checkout {
                    public static void main(String[] a) {
                        System.out.println("Checkout started");
                        Log.info("order {}", 42);   // compiled to: invokestatic Log.info:(Ljava/lang/String;[Ljava/lang/Object;)V
                        System.out.println("Checkout finished");
                    }
                }""");
        System.out.println("Run 1: Checkout and Log v1, compiled together");
        run(dir);

        // Version 2 changes the signature. Same source call would still compile, but Checkout.class is NOT recompiled.
        compile(dir, "Log.java", """
                public class Log {
                    public static void info(String msg, Object arg) { System.out.println("v2 info: " + msg); }
                }""");
        System.out.println("Run 2: the old Checkout.class with Log v2");
        run(dir);
    }

    static void run(Path dir) throws Exception {
        try (URLClassLoader loader = new URLClassLoader(new URL[] { dir.toUri().toURL() }, null)) {
            Class.forName("Checkout", true, loader).getMethod("main", String[].class).invoke(null, (Object) new String[0]);
        } catch (InvocationTargetException e) {
            System.out.println(e.getCause());
        }
    }
}
