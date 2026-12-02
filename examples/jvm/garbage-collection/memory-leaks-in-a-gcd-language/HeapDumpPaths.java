// @run-on: 21
// @jvm-flags: -Xmx64m
// @nondeterministic: the dump's size, array indices and the order of objects in the dump change between runs
import com.sun.management.HotSpotDiagnosticMXBean;
import java.io.*;
import java.lang.management.ManagementFactory;
import java.nio.file.*;
import java.util.*;

/** Take a real heap dump (what jcmd GC.heap_dump writes), then read it the way a heap analyzer does. */
public class HeapDumpPaths {
    static class OrderDraft {                              // a checkout that was started and abandoned
        final long id; final byte[] invoicePreview = new byte[50_000];
        OrderDraft(long id) { this.id = id; }
    }
    static final Map<Long, OrderDraft> DRAFTS = new HashMap<>();   // the leak: nothing ever removes a draft

    static void checkoutTraffic() { for (long id = 1; id <= 200; id++) DRAFTS.put(id, new OrderDraft(id)); }

    public static void main(String[] args) throws Exception {
        checkoutTraffic();
        Path file = Files.createTempDirectory("dump").resolve("bookshelf.hprof");
        ManagementFactory.getPlatformMXBean(HotSpotDiagnosticMXBean.class).dumpHeap(file.toString(), true); // live=true: full GC first
        System.out.printf("Heap dump written: %.1f MB%n", Files.size(file) / 1e6);

        Hprof dump = Hprof.read(file);
        Files.delete(file);
        long drafts = dump.classOf.values().stream().filter(c -> dump.className(c).equals("HeapDumpPaths$OrderDraft")).count();
        System.out.println("OrderDraft instances in the dump: " + drafts);
        long target = dump.classOf.keySet().stream().filter(o -> dump.className(dump.classOf.get(o)).equals("HeapDumpPaths$OrderDraft")).findFirst().orElseThrow();
        System.out.println("Shortest path from a GC root to one OrderDraft:");
        for (String step : dump.pathFromRoot(target)) System.out.println("  " + step);
    }

    /** A minimal reader for the HPROF binary format (see the format comment in HotSpot's heapDumper.cpp). */
    static final class Hprof {
        record Edge(long from, String label) {}
        final Map<Long, String> strings = new HashMap<>(), classNames = new HashMap<>();
        final Map<Long, Long> classOf = new HashMap<>(), superOf = new HashMap<>();
        final Map<Long, List<String[]>> fieldsOf = new HashMap<>();       // class -> [name, type] of its own instance fields
        final Map<Long, byte[]> instanceData = new HashMap<>();
        final Map<Long, List<Edge>> incoming = new HashMap<>();
        final Map<Long, String> roots = new LinkedHashMap<>();
        DataInputStream in;

        static Hprof read(Path file) throws IOException {
            Hprof h = new Hprof();
            try (var in = new DataInputStream(new BufferedInputStream(Files.newInputStream(file)))) {
                h.in = in;
                while (in.readByte() != 0) {}                           // "JAVA PROFILE 1.0.2\0"
                if (in.readInt() != 8) throw new IOException("expected 8-byte ids");
                in.readLong();                                          // time stamp
                for (int tag; (tag = in.read()) != -1; ) {
                    in.readInt();                                       // microseconds since the time stamp
                    long len = Integer.toUnsignedLong(in.readInt());
                    switch (tag) {
                        case 0x01 -> { long id = in.readLong(); h.strings.put(id, new String(in.readNBytes((int) len - 8), "UTF-8")); }
                        case 0x02 -> { in.readInt(); long cls = in.readLong(); in.readInt(); h.classNames.put(cls, h.strings.get(in.readLong())); }
                        case 0x0C, 0x1C -> h.heapDump(len);
                        default -> in.skipNBytes(len);
                    }
                }
            }
            h.instanceData.forEach(h::instanceEdges);
            return h;
        }

        void heapDump(long len) throws IOException {
            for (long end = len; end > 0; ) {
                int sub = in.readUnsignedByte(); end -= 1;
                long start = end;
                switch (sub) {
                    case 0xFF, 0x05, 0x07 -> { root(in.readLong(), sub == 0x05 ? "system class" : sub == 0x07 ? "busy monitor" : "unknown"); end -= 8; }
                    case 0x01 -> { root(in.readLong(), "JNI global"); in.readLong(); end -= 16; }
                    case 0x02, 0x03 -> { root(in.readLong(), sub == 0x03 ? "Java stack frame" : "JNI local"); in.readLong(); end -= 16; }
                    case 0x04, 0x06 -> { root(in.readLong(), "native stack / thread block"); in.readInt(); end -= 12; }
                    case 0x08 -> { root(in.readLong(), "thread object"); in.readLong(); end -= 16; }
                    case 0x20 -> end -= classDump();
                    case 0x21 -> { long id = in.readLong(); in.readInt(); classOf.put(id, in.readLong()); int n = in.readInt();
                                   instanceData.put(id, in.readNBytes(n)); end -= 24 + n; }
                    case 0x22 -> { long id = in.readLong(); in.readInt(); int n = in.readInt(); classOf.put(id, in.readLong());
                                   for (int i = 0; i < n; i++) edge(in.readLong(), id, "[" + i + "]"); end -= 24 + 8L * n; }
                    case 0x23 -> { long id = in.readLong(); in.readInt(); int n = in.readInt(); int type = in.readUnsignedByte();
                                   in.skipNBytes((long) n * size(type)); end -= 17 + (long) n * size(type); }
                    default -> throw new IOException("unknown sub-record " + sub);
                }
                if (end >= start) throw new IOException("no progress");
            }
        }

        long classDump() throws IOException {
            long id = in.readLong(); in.readInt(); long sup = in.readLong(); long loader = in.readLong();
            in.skipNBytes(32); in.readInt();                            // signers, domain, reserved x2, instance size
            long read = 64;
            int cp = in.readUnsignedShort(); read += 2;
            for (int i = 0; i < cp; i++) { in.readUnsignedShort(); int t = in.readUnsignedByte(); in.skipNBytes(size(t)); read += 3 + size(t); }
            int statics = in.readUnsignedShort(); read += 2;
            for (int i = 0; i < statics; i++) {
                String name = strings.get(in.readLong()); int t = in.readUnsignedByte(); read += 9 + size(t);
                if (t == 2) edge(in.readLong(), id, "static " + name); else in.skipNBytes(size(t));
            }
            int fields = in.readUnsignedShort(); read += 2;
            List<String[]> list = new ArrayList<>();
            for (int i = 0; i < fields; i++) { list.add(new String[] {strings.get(in.readLong()), "" + in.readUnsignedByte()}); read += 9; }
            fieldsOf.put(id, list); superOf.put(id, sup);
            edge(loader, id, "class loader");
            return read;
        }

        void instanceEdges(long id, byte[] data) {
            var buf = java.nio.ByteBuffer.wrap(data);
            boolean reference = false;
            for (long c = classOf.get(id); c != 0; c = superOf.getOrDefault(c, 0L)) {
                if (className(c).equals("java.lang.ref.Reference")) reference = true;
                for (String[] f : fieldsOf.getOrDefault(c, List.of())) {
                    int t = Integer.parseInt(f[1]);
                    if (t != 2) { buf.position(buf.position() + size(t)); continue; }
                    long target = buf.getLong();
                    if (!(reference && f[0].equals("referent"))) edge(target, id, f[0]);   // weak/soft/phantom links don't hold
                }
            }
            edge(classOf.get(id), id, "class");
        }

        void root(long id, String kind) { roots.putIfAbsent(id, kind); }
        void edge(long to, long from, String label) { if (to != 0) incoming.computeIfAbsent(to, k -> new ArrayList<>()).add(new Edge(from, label)); }
        static int size(int type) { return switch (type) { case 2, 11, 7 -> 8; case 4, 8 -> 1; case 5, 9 -> 2; default -> 4; }; }

        String className(long cls) {
            String n = classNames.getOrDefault(cls, "?").replace('/', '.');
            return n.startsWith("[L") ? n.substring(2, n.length() - 1) + "[]" : n;   // [Ljava.lang.Object; -> java.lang.Object[]
        }
        String describe(long id) { return classNames.containsKey(id) ? "class " + className(id) : className(classOf.getOrDefault(id, 0L)); }

        /** Breadth-first search backwards from the object until a GC root is reached (what "path to GC roots" shows). */
        List<String> pathFromRoot(long target) {
            Map<Long, Edge> via = new HashMap<>();
            Deque<Long> todo = new ArrayDeque<>(List.of(target));
            via.put(target, null);
            while (!todo.isEmpty()) {
                long o = todo.removeFirst();
                if (roots.containsKey(o)) {
                    List<String> path = new ArrayList<>(List.of("GC root (" + roots.get(o) + "): " + describe(o)));
                    for (Edge e = via.get(o); e != null; o = e.from(), e = via.get(o)) path.add("  -> " + e.label() + ": " + describe(e.from()));
                    return path;
                }
                for (Edge e : incoming.getOrDefault(o, List.of()))
                    if (!via.containsKey(e.from())) { via.put(e.from(), new Edge(o, e.label())); todo.addLast(e.from()); }
            }
            return List.of("no path: the object is unreachable");
        }
    }
}
