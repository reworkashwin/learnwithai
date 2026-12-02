import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Like Tomcat: two loaders of the same class, created without names. Then a cast from one web app's Book to the other's. */
public class UnnamedLoaders {

    public static class Book {
        public String title() { return "Dune"; }
    }

    /** Code that runs inside one "web app": its Book means that loader's Book. */
    public static class Caster {
        public static String take(Object o) { return ((Book) o).title(); }
    }

    static class WebappLoader extends ClassLoader {
        WebappLoader() { super(ClassLoader.getPlatformClassLoader()); }       // no name, like Tomcat's loaders

        @Override protected Class<?> findClass(String name) throws ClassNotFoundException {
            try (InputStream in = UnnamedLoaders.class.getResourceAsStream("/" + name.replace('.', '/') + ".class")) {
                if (in == null) throw new ClassNotFoundException(name);
                byte[] bytes = in.readAllBytes();
                return defineClass(name, bytes, 0, bytes.length);
            } catch (java.io.IOException e) {
                throw new ClassNotFoundException(name, e);
            }
        }
    }

    public static void main(String[] args) throws Exception {
        WebappLoader shop = new WebappLoader(), admin = new WebappLoader();
        Object shopBook = shop.loadClass("UnnamedLoaders$Book").getDeclaredConstructor().newInstance();
        try {
            admin.loadClass("UnnamedLoaders$Caster").getMethod("take", Object.class).invoke(null, shopBook);
        } catch (java.lang.reflect.InvocationTargetException e) {
            System.out.println(e.getCause().getClass().getName() + ":");
            System.out.println(stableHashes(e.getCause().getMessage()));
        }
    }

    /** Identity hash codes change on every run; give each distinct one a stable label instead. */
    static String stableHashes(String message) {
        Map<String, String> labels = new LinkedHashMap<>();
        Matcher m = Pattern.compile("@[0-9a-f]+").matcher(message);
        StringBuilder sb = new StringBuilder();
        while (m.find()) m.appendReplacement(sb, labels.computeIfAbsent(m.group(), h -> "@<hash " + (char) ('A' + labels.size()) + ">"));
        return m.appendTail(sb).toString().replace("; ", ";\n  ").replace(" (", "\n  (");
    }
}
// @run-on: 21
