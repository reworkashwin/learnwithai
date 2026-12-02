/** Allocate about 100 MB of short-lived search results in a 32 MB heap, and let -Xlog:gc show each collection. */
public class WatchTheCollector {
    static Object sink;

    public static void main(String[] args) {
        for (int request = 0; request < 10_000; request++) {
            sink = new byte[10_240];                     // ~10 KB per request, garbage as soon as the next one starts
        }
        System.out.println("handled 10,000 requests, about 100 MB allocated, never freed by hand");
    }
}
// @run-on: 21
// @jvm-flags: -Xmx32m -Xlog:gc
// @nondeterministic: how many collections run, when, and how long each takes depend on timing and on the machine
