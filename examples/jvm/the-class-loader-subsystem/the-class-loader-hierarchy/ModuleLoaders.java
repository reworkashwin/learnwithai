import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;

public class ModuleLoaders {
    public static void main(String[] args) {
        // Every module the JVM resolved at startup, grouped by the class loader it is defined to.
        Map<String, TreeSet<String>> byLoader = new TreeMap<>();
        for (Module m : ModuleLayer.boot().modules()) {
            ClassLoader l = m.getClassLoader();
            String loader = l == null ? "bootstrap" : l.getName();
            byLoader.computeIfAbsent(loader, k -> new TreeSet<>()).add(m.getName());
        }
        byLoader.forEach((loader, modules) -> {
            System.out.println(loader + " (" + modules.size() + " modules)");
            System.out.println("    " + String.join(", ", modules.stream().limit(8).toList()) + (modules.size() > 8 ? ", …" : ""));
        });
    }
}
// @run-on: 21
