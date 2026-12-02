import javax.tools.ToolProvider;
import java.lang.ref.WeakReference;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;

/** Two "web apps" in one JVM, each with its own version of the same library class. Then a hot reload. */
public class TwoVersions {

    static Path compileGreeter(String version, String greeting) throws Exception {
        Path dir = Files.createTempDirectory("greeter-" + version);
        Path src = dir.resolve("Greeter.java");
        Files.writeString(src, """
                public class Greeter implements java.util.function.Supplier<String> {
                    public static final String VERSION = "%s";
                    public String get() { return "%s"; }
                }""".formatted(version, greeting));
        if (ToolProvider.getSystemJavaCompiler().run(null, null, null, "-d", dir.toString(), src.toString()) != 0)
            throw new IllegalStateException("javac failed");
        return dir;
    }

    @SuppressWarnings("unchecked")
    static java.util.function.Supplier<String> load(URLClassLoader loader) throws Exception {
        // Supplier comes from the bootstrap loader, so both apps share that one interface.
        return (java.util.function.Supplier<String>) loader.loadClass("Greeter").getDeclaredConstructor().newInstance();
    }

    public static void main(String[] args) throws Exception {
        URLClassLoader shopApp = new URLClassLoader("shop-app", new URL[] { compileGreeter("1.0", "Hello").toUri().toURL() }, null);
        URLClassLoader adminApp = new URLClassLoader("admin-app", new URL[] { compileGreeter("2.0", "Namaste").toUri().toURL() }, null);

        var shopGreeter = load(shopApp);
        var adminGreeter = load(adminApp);
        System.out.println("shop-app  uses Greeter " + shopGreeter.getClass().getField("VERSION").get(null) + ": " + shopGreeter.get());
        System.out.println("admin-app uses Greeter " + adminGreeter.getClass().getField("VERSION").get(null) + ": " + adminGreeter.get());
        System.out.println("same name, different classes? " + (shopGreeter.getClass().getName().equals(adminGreeter.getClass().getName())
                && shopGreeter.getClass() != adminGreeter.getClass()));

        // Hot reload of shop-app: throw away its loader and load the new version with a fresh one.
        WeakReference<Class<?>> oldClass = new WeakReference<>(shopGreeter.getClass());
        shopGreeter = null;
        shopApp.close();
        shopApp = null;
        URLClassLoader shopApp2 = new URLClassLoader("shop-app-reloaded", new URL[] { compileGreeter("1.1", "Hello again").toUri().toURL() }, null);
        System.out.println("shop-app reloaded: Greeter " + load(shopApp2).getClass().getField("VERSION").get(null) + ": " + load(shopApp2).get());

        for (int i = 0; i < 10 && oldClass.get() != null; i++) { System.gc(); Thread.sleep(50); }
        System.out.println("old Greeter 1.0 class unloaded after GC? " + (oldClass.get() == null));
    }
}
// @nondeterministic: class unloading depends on when the garbage collector runs; the last line could print false
