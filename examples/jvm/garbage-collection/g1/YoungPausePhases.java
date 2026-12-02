/** Old Books on a shelf array get new young Books stored into them: the next young GC must find those old→young references. */
public class YoungPausePhases {
    record Book(String title, int pages) {}

    public static void main(String[] args) {
        Book[] shelf = new Book[200_000];                 // the array and its Books are long-lived
        for (int i = 0; i < shelf.length; i++) shelf[i] = new Book("Old", i);
        System.gc();                                      // full GC: everything above is now in old regions
        System.out.println(">> shelf is old; now storing new Books into every 7th slot");
        for (int round = 0; round < 40; round++)
            for (int i = 0; i < shelf.length; i += 7) shelf[i] = new Book("New", round);   // old -> young references
        System.out.println(">> done: " + shelf[0]);
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseG1GC -Xmx64m -Xlog:gc,gc+phases=debug:stdout:tags
// @stdout-filter: ^>>|GC\(1\) (Pause Young|  Pre Evacuate Collection Set|  Merge Heap Roots|    Remembered Sets|      Merged Cards|      Dirty Cards|  Evacuate Collection Set|    Ext Root Scanning|    Scan Heap Roots|      Scanned Cards|    Object Copy|  Post Evacuate Collection Set)
// @nondeterministic: card counts and times vary between runs
