// @jvm-flags: --add-opens java.base/java.util=ALL-UNNAMED
import java.lang.reflect.Field;
import java.util.HashMap;

/**
 * Looks inside a real java.util.HashMap using reflection, to print its private
 * fields after each put. Only for learning: never do this in production code.
 */
public class PeekInside {

    static Object read(Object target, Class<?> type, String field) throws Exception {
        Field f = type.getDeclaredField(field);
        f.setAccessible(true);
        return f.get(target);
    }

    static void dump(String step, HashMap<?, ?> map) throws Exception {
        Object[] table = (Object[]) read(map, HashMap.class, "table");
        int threshold = (int) read(map, HashMap.class, "threshold");
        System.out.println("== " + step);
        if (table == null) {
            System.out.println("   table = null, size = " + map.size() + ", threshold = " + threshold);
            return;
        }
        System.out.println("   table length = " + table.length + ", size = " + map.size()
                + ", threshold = " + threshold);
        for (int i = 0; i < table.length; i++) {
            Object node = table[i];
            if (node == null) continue;
            StringBuilder chain = new StringBuilder();
            Class<?> nodeType = node.getClass();
            while (node != null) {
                if (chain.length() > 0) chain.append(" -> ");
                chain.append("[hash=").append(read(node, nodeType, "hash"))
                     .append(" ").append(read(node, nodeType, "key"))
                     .append("=").append(read(node, nodeType, "value")).append("]");
                node = read(node, nodeType, "next");
            }
            System.out.println("   bucket " + i + ": " + chain);
        }
    }

    public static void main(String[] args) throws Exception {
        HashMap<Integer, String> employees = new HashMap<>();
        dump("new HashMap<>()", employees);

        employees.put(101, "Ashwin");
        dump("put(101, \"Ashwin\")", employees);

        employees.put(102, "Rahul");
        employees.put(103, "Gowtham");
        dump("put(102, \"Rahul\"), put(103, \"Gowtham\")", employees);

        String old = employees.put(102, "Rahul K");
        dump("put(102, \"Rahul K\") returned \"" + old + "\"", employees);

        employees.put(117, "Meera");
        dump("put(117, \"Meera\")", employees);

        for (int id = 104; id <= 112; id++) {
            employees.put(id, "Employee " + id);
        }
        dump("after 9 more puts (104..112): size 13 > threshold 12", employees);
    }
}
