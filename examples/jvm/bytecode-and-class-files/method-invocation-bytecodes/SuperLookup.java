import javax.tools.ToolProvider;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;

/** super.price() is looked up at run time, starting from the direct superclass. Real javac, real JVM. */
public class SuperLookup {

    static void compile(Path dir, String file, String source) throws Exception {
        Files.writeString(dir.resolve(file), source);
        int rc = ToolProvider.getSystemJavaCompiler().run(null, null, null,
                "-d", dir.toString(), "-cp", dir.toString(), dir.resolve(file).toString());
        if (rc != 0) throw new IllegalStateException("javac failed");
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("super-lookup");

        compile(dir, "Base.java", """
                public class Base {
                    public int price() { return 40; }
                }""");
        // Version 1 of Book: it doesn't declare price(); it inherits Base.price.
        compile(dir, "Book.java", """
                public class Book extends Base { }""");
        compile(dir, "Ebook.java", """
                public class Ebook extends Book {
                    @Override public int price() { return super.price() / 2; }   // invokespecial Book.price:()I
                    public static void main(String[] a) { System.out.println("Ebook price: " + new Ebook().price()); }
                }""");
        System.out.println("Run 1: Book inherits price() from Base");
        run(dir);

        // Version 2 of Book declares its own price(). Ebook.class is NOT recompiled.
        compile(dir, "Book.java", """
                public class Book extends Base {
                    @Override public int price() { return 100; }
                }""");
        System.out.println("Run 2: Book now declares price(); the old Ebook.class is reused");
        run(dir);
    }

    static void run(Path dir) throws Exception {
        try (URLClassLoader loader = new URLClassLoader(new URL[] { dir.toUri().toURL() }, null)) {
            Class.forName("Ebook", true, loader).getMethod("main", String[].class).invoke(null, (Object) new String[0]);
        }
    }
}
