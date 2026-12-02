// @javap: -v -p
public class OrderService {

    public record Line(String isbn, int pages) {}       // a nested type: its own class file

    static boolean accept(Line line) {
        return line.pages() <= Limits.MAX_PAGES;         // 5000: a compile-time constant
    }

    static boolean acceptWords(int words) {
        return words <= Limits.MAX_WORDS;                // 70000: also a constant, too big for sipush
    }

    static boolean acceptBoxed(int pages) {
        return pages <= Limits.BOXED_MAX;                // not a constant: read at run time
    }

    public static void main(String[] args) {
        System.out.println(accept(new Line("978-0441013593", 412)));
        System.out.println(acceptWords(80000));
        System.out.println(acceptBoxed(6000));
    }
}

class Limits {
    static final int MAX_PAGES = 5000;
    static final int MAX_WORDS = 70000;
    static final Integer BOXED_MAX = Integer.valueOf(5000);
}
