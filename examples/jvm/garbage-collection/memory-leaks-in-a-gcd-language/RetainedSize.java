// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true --add-opens java.base/java.lang=ALL-UNNAMED
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
import java.lang.reflect.Array;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.*;
import org.openjdk.jol.info.GraphLayout;
import org.openjdk.jol.vm.VM;

/** What a heap analyzer computes: shallow size, dominator tree and retained size, over a real object graph. */
public class RetainedSize {
    static class Book { final String title; final byte[] cover; Book(String t, byte[] c) { title = t; cover = c; } }
    static class Cart { final Book[] items; Cart(Book[] items) { this.items = items; } }
    static class Session { final String user; final Cart cart; Session(String u, Cart c) { user = u; cart = c; } }
    static class SessionCache { final Session[] sessions; SessionCache(Session[] s) { sessions = s; } }

    static final Map<Object, String> NAMES = new IdentityHashMap<>();

    static <T> T named(String name, T o) { NAMES.put(o, name); return o; }

    public static void main(String[] args) throws Exception {
        Book dune = named("Book Dune", new Book("Dune", new byte[30_000]));
        Book emma = named("Book Emma", new Book("Emma", new byte[20_000]));
        Book gita = named("Book Gita", new Book("Gita", new byte[10_000]));
        Session priya = named("Session priya", new Session("priya", named("Cart priya", new Cart(new Book[] {dune, emma}))));
        Session rahul = named("Session rahul", new Session("rahul", named("Cart rahul", new Cart(new Book[] {dune, gita}))));
        SessionCache cache = named("SessionCache", new SessionCache(new Session[] {priya, rahul}));

        Graph g = Graph.walk(cache);
        int[] idom = g.dominators();
        long[] retained = g.retainedSizes(idom);
        System.out.println("Dominator tree (shallow / retained bytes):");
        g.printTree(idom, retained, 0, "");

        System.out.println();
        for (Session s : List.of(priya, rahul))
            System.out.printf("%s: reachable from it %,d bytes, retained by it %,d bytes%n",
                    NAMES.get(s), GraphLayout.parseInstance(s).totalSize(), retained[g.index(s)]);

        long before = GraphLayout.parseInstance(cache).totalSize();
        cache.sessions[1] = null;                        // rahul logs out: cut the only path to his session
        long after = GraphLayout.parseInstance(cache).totalSize();
        System.out.printf("Cutting the path to Session rahul shrinks what the cache reaches by %,d bytes (retained size said %,d)%n",
                before - after, retained[g.index(rahul)]);
    }

    /** The object graph reachable from one root, with every reference as an edge. */
    static final class Graph {
        final List<Object> objects = new ArrayList<>();
        final Map<Object, Integer> ids = new IdentityHashMap<>();
        final List<List<Integer>> out = new ArrayList<>(), in = new ArrayList<>();

        int index(Object o) { return ids.get(o); }

        static Graph walk(Object root) throws IllegalAccessException {
            Graph g = new Graph();
            Deque<Object> todo = new ArrayDeque<>(List.of(root));
            g.add(root);
            while (!todo.isEmpty()) {
                Object o = todo.pop();
                for (Object t : references(o)) {
                    if (!g.ids.containsKey(t)) { g.add(t); todo.push(t); }
                    g.out.get(g.index(o)).add(g.index(t));
                    g.in.get(g.index(t)).add(g.index(o));
                }
            }
            return g;
        }

        void add(Object o) { ids.put(o, objects.size()); objects.add(o); out.add(new ArrayList<>()); in.add(new ArrayList<>()); }

        static List<Object> references(Object o) throws IllegalAccessException {
            List<Object> refs = new ArrayList<>();
            Class<?> c = o.getClass();
            if (c.isArray()) {
                if (!c.getComponentType().isPrimitive())
                    for (int i = 0; i < Array.getLength(o); i++) if (Array.get(o, i) != null) refs.add(Array.get(o, i));
                return refs;
            }
            for (; c != null; c = c.getSuperclass())
                for (Field f : c.getDeclaredFields()) {
                    if (Modifier.isStatic(f.getModifiers()) || f.getType().isPrimitive()) continue;
                    f.setAccessible(true);
                    if (f.get(o) != null) refs.add(f.get(o));
                }
            return refs;
        }

        /** Iterative dominators (Cooper, Harvey, Kennedy): node 0 is the root. */
        int[] dominators() {
            List<Integer> order = new ArrayList<>();
            postorder(0, new boolean[objects.size()], order);
            int[] rpo = new int[objects.size()];
            for (int i = 0; i < order.size(); i++) rpo[order.get(i)] = order.size() - 1 - i;
            Collections.reverse(order);
            int[] idom = new int[objects.size()];
            Arrays.fill(idom, -1);
            idom[0] = 0;
            for (boolean changed = true; changed; ) {
                changed = false;
                for (int n : order) {
                    if (n == 0) continue;
                    int d = -1;
                    for (int p : in.get(n)) if (idom[p] != -1) d = d == -1 ? p : intersect(p, d, idom, rpo);
                    if (idom[n] != d) { idom[n] = d; changed = true; }
                }
            }
            return idom;
        }

        void postorder(int n, boolean[] seen, List<Integer> order) {
            seen[n] = true;
            for (int t : out.get(n)) if (!seen[t]) postorder(t, seen, order);
            order.add(n);
        }

        static int intersect(int a, int b, int[] idom, int[] rpo) {
            while (a != b) {
                while (rpo[a] > rpo[b]) a = idom[a];
                while (rpo[b] > rpo[a]) b = idom[b];
            }
            return a;
        }

        /** Retained size = own shallow size + retained sizes of the nodes it immediately dominates. */
        long[] retainedSizes(int[] idom) {
            long[] r = new long[objects.size()];
            for (int n = 0; n < objects.size(); n++) r[n] = VM.current().sizeOf(objects.get(n));
            Integer[] byDepth = new Integer[objects.size()];
            for (int n = 0; n < byDepth.length; n++) byDepth[n] = n;
            Arrays.sort(byDepth, Comparator.comparingInt((Integer n) -> depth(n, idom)).reversed());
            for (int n : byDepth) if (n != 0) r[idom[n]] += r[n];
            return r;
        }

        int depth(int n, int[] idom) { int d = 0; for (; n != 0; n = idom[n]) d++; return d; }

        void printTree(int[] idom, long[] retained, int n, String indent) {
            Object o = objects.get(n);
            if (o instanceof byte[] && idom[n] != n && objects.get(idom[n]) instanceof String) return; // a String's own bytes
            System.out.printf("%-34s %,7d / %,7d%n", indent + label(o), VM.current().sizeOf(o), retained[n]);
            for (int c = 0; c < objects.size(); c++) if (c != n && idom[c] == n) printTree(idom, retained, c, indent + "  ");
        }

        static String label(Object o) {
            if (NAMES.containsKey(o)) return NAMES.get(o);
            if (o instanceof String s) return "String \"" + s + "\"";
            if (o instanceof byte[] b) return "byte[" + b.length + "]";
            return o.getClass().getSimpleName();
        }
    }
}
