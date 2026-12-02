import javax.tools.ToolProvider;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.function.Supplier;

/** What if Greeter did NOT implement a JDK interface? */
public class NoSharedInterface {

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("greeter-plain");
        Path src = dir.resolve("Greeter.java");
        Files.writeString(src, """
                public class Greeter {                              // no shared interface
                    public String get() { return "Hello"; }
                }""");
        if (ToolProvider.getSystemJavaCompiler().run(null, null, null, "-d", dir.toString(), src.toString()) != 0)
            throw new IllegalStateException("javac failed");

        try (URLClassLoader shopApp = new URLClassLoader("shop-app", new URL[] { dir.toUri().toURL() }, null)) {
            Object greeter = shopApp.loadClass("Greeter").getDeclaredConstructor().newInstance();
            System.out.println("reflection: " + greeter.getClass().getMethod("get").invoke(greeter));
            try {
                @SuppressWarnings("unchecked") Supplier<String> s = (Supplier<String>) greeter;
                System.out.println("as a Supplier: " + s.get());
            } catch (ClassCastException e) {
                System.out.println("as a Supplier: ClassCastException, Greeter is not a Supplier");
            }
        }
    }
}
