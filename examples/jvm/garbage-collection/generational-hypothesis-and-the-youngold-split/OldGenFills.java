import java.util.ArrayDeque;

/** A "recently viewed" cache keeps the last 6,000 Books (about 6 MB): each lives long enough to be promoted, then dies old. */
public class OldGenFills {
    record Book(String title, byte[] cover) {}

    public static void main(String[] args) {
        ArrayDeque<Book> recentlyViewed = new ArrayDeque<>();
        for (int i = 0; i < 60_000; i++) {
            recentlyViewed.addLast(new Book("Book " + (i % 100), new byte[1000]));
            if (recentlyViewed.size() > 6_000) recentlyViewed.removeFirst();     // the oldest entry becomes garbage
        }
        System.out.println(">> done; cache holds " + recentlyViewed.size() + " Books");
    }
}
// @run-on: 21
// @jvm-flags: -XX:+UseSerialGC -Xmx24m -Xmn4m -Xlog:gc=trace:stdout:tags
// @stdout-filter: ^>>|not safe|Pause
// @nondeterministic: pause times and the exact number of collections vary between runs
