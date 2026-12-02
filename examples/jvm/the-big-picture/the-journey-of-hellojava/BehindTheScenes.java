// @nondeterministic: Which modules exist, and so the counts per loader, depend on the JDK version and build.
// @run-on: 21
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;

public class BehindTheScenes {

    public static void main(String[] args) {
        System.out.println("Loader of BehindTheScenes : " + BehindTheScenes.class.getClassLoader().getName());
        System.out.println("Loader of java.sql.Driver : " + java.sql.Driver.class.getClassLoader().getName());
        System.out.println("Loader of java.lang.String: " + String.class.getClassLoader());
        System.out.println("Thread running main()     : " + Thread.currentThread().getName());

        // Which loader is responsible for each module resolved at startup? (null = bootstrap)
        Map<String, TreeSet<String>> byLoader = new TreeMap<>();
        for (Module m : ModuleLayer.boot().modules()) {
            ClassLoader l = m.getClassLoader();
            byLoader.computeIfAbsent(l == null ? "bootstrap" : l.getName(), k -> new TreeSet<>()).add(m.getName());
        }
        for (String loader : new String[] { "bootstrap", "platform", "app" }) {
            TreeSet<String> mods = byLoader.get(loader);
            System.out.printf("%-9s defines %2d modules, e.g. %s%n", loader, mods.size(),
                    mods.stream().filter(n -> n.matches("java\\.(base|logging|xml|desktop|management|sql|net\\.http)|jdk\\.(compiler|jshell)")).toList());
        }
    }
}
