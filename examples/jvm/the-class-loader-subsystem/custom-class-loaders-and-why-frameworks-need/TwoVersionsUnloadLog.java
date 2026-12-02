import javax.tools.ToolProvider;
import java.lang.ref.WeakReference;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;

/** Load Greeter in its own loader, drop every reference, run GC, and watch HotSpot's unload log. */
public class TwoVersionsUnloadLog {

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("greeter");
        Files.writeString(dir.resolve("Greeter.java"), "public class Greeter { }");
        ToolProvider.getSystemJavaCompiler().run(null, null, null, "-d", dir.toString(), dir.resolve("Greeter.java").toString());

        URLClassLoader shopApp = new URLClassLoader("shop-app", new URL[] { dir.toUri().toURL() }, null);
        WeakReference<Class<?>> oldClass = new WeakReference<>(shopApp.loadClass("Greeter"));
        shopApp.close();
        shopApp = null;                                                   // nothing references the loader any more

        for (int i = 0; i < 10 && oldClass.get() != null; i++) { System.gc(); Thread.sleep(50); }
        System.out.println("old Greeter class unloaded after GC? " + (oldClass.get() == null));
    }
}
// @nondeterministic: class unloading depends on when the garbage collector runs; the unloading line may be missing and the last line could print false
// @jvm-flags: -Xlog:class+unload
// @stdout-filter: unloading class Greeter|unloaded after GC
