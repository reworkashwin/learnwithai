public class CodeCacheFull {
    public static void main(String[] args) throws Exception {
        // With -Xcomp, HotSpot compiles every method before its first run, so even an
        // almost idle program fills a tiny code cache.
        Thread.sleep(3_000);
        System.out.println("main finished: the program kept running");
    }
}
// @run-on: 21
// @jvm-flags: -Xcomp -XX:ReservedCodeCacheSize=4m -XX:+SegmentedCodeCache
// @nondeterministic: which CodeHeap fills first, and when, depends on compilation timing
