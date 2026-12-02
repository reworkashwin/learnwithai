// @jvm-flags: --add-opens java.base/java.util=ALL-UNNAMED
import java.lang.reflect.Field;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;

/**
 * Ground truth for the hashmap visualization: runs scenarios.txt on a real
 * java.util.HashMap and prints its internal state (via reflection) after every op,
 * one JSON object per line. Compared against the TypeScript simulation in tests.
 */
public class HashMapFixture {

    record Key(String name, int h) {
        @Override public int hashCode() { return h; }
        @Override public String toString() { return name + "#" + h; }
    }

    static Object field(Object o, String name) throws Exception {
        Class<?> c = o.getClass();
        while (c != null) {
            try {
                Field f = c.getDeclaredField(name);
                f.setAccessible(true);
                return f.get(o);
            } catch (NoSuchFieldException e) {
                c = c.getSuperclass();
            }
        }
        throw new NoSuchFieldException(name);
    }

    static Object key(String type, String text) {
        return switch (type) {
            case "int" -> Integer.valueOf(text);
            case "str" -> text;
            case "key" -> new Key(text.substring(0, text.indexOf('#')), Integer.parseInt(text.substring(text.indexOf('#') + 1)));
            default -> throw new IllegalArgumentException(type);
        };
    }

    static String q(Object k) {
        return "\"" + k.toString().replace("\"", "\\\"") + "\"";
    }

    static String state(HashMap<Object, Object> map) throws Exception {
        Object[] table = (Object[]) field(map, "table");
        StringBuilder sb = new StringBuilder();
        sb.append("\"cap\":").append(table == null ? 0 : table.length)
          .append(",\"size\":").append(map.size())
          .append(",\"threshold\":").append(field(map, "threshold"))
          .append(",\"buckets\":[");
        boolean firstBucket = true;
        if (table != null) {
            for (int i = 0; i < table.length; i++) {
                Object node = table[i];
                if (node == null) continue;
                boolean tree = node.getClass().getSimpleName().equals("TreeNode");
                if (!firstBucket) sb.append(',');
                firstBucket = false;
                sb.append("{\"index\":").append(i).append(",\"tree\":").append(tree).append(",\"chain\":[");
                List<String> treeNodes = new ArrayList<>();
                boolean first = true;
                for (Object n = node; n != null; n = field(n, "next")) {
                    if (!first) sb.append(',');
                    first = false;
                    sb.append(q(field(n, "key")));
                    if (tree) {
                        Object l = field(n, "left"), r = field(n, "right"), p = field(n, "parent");
                        treeNodes.add("{\"key\":" + q(field(n, "key"))
                                + ",\"left\":" + (l == null ? "null" : q(field(l, "key")))
                                + ",\"right\":" + (r == null ? "null" : q(field(r, "key")))
                                + ",\"parent\":" + (p == null ? "null" : q(field(p, "key")))
                                + ",\"red\":" + field(n, "red") + "}");
                    }
                }
                sb.append(']');
                if (tree) sb.append(",\"nodes\":[").append(String.join(",", treeNodes)).append(']');
                sb.append('}');
            }
        }
        return sb.append(']').toString();
    }

    public static void main(String[] args) throws Exception {
        HashMap<Object, Object> map = null;
        String scenario = null;
        for (String line : Files.readAllLines(Path.of("scenarios.txt"))) {
            line = line.strip();
            if (line.isEmpty() || line.startsWith("#")) continue;
            String[] p = line.split(" ");
            if (p[0].equals("scenario")) {
                scenario = p[1];
                map = new HashMap<>();
                continue;
            }
            Object k = key(p[1], p[2]);
            String result;
            if (p[0].equals("put")) {
                Object old = map.put(k, p[3]);
                result = old == null ? "null" : q(old);
            } else {
                Object v = map.get(k);
                result = v == null ? "null" : q(v);
            }
            System.out.println("{\"scenario\":\"" + scenario + "\",\"op\":" + q(line) + ",\"result\":" + result + "," + state(map) + "}");
        }
    }
}
