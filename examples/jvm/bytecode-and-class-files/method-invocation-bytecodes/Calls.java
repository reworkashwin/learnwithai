import java.util.ArrayList;
import java.util.List;

public class Calls {

    interface Priced { int price(); }

    static class Book implements Priced {
        final int pages;
        Book(int pages) { this.pages = pages; }
        public int price() { return pages / 10; }
        @Override public String toString() { return "Book"; }
    }

    static class Ebook extends Book {
        Ebook(int pages) { super(pages); }                       // invokespecial (super constructor)
        @Override public int price() { return super.price() / 2; } // invokespecial (super method)
        @Override public String toString() { return "Ebook"; }
    }

    private int secret() { return 42; }

    static int twice(int x) { return 2 * x; }

    public static void main(String[] args) {
        int t = twice(21);                                // invokestatic
        Book b = new Ebook(400);                          // new + invokespecial <init>
        int p = b.price();                                // invokevirtual
        Priced pr = b;
        int q = pr.price();                               // invokeinterface
        List<Book> list = new ArrayList<>();
        list.add(b);                                      // invokeinterface (List.add)
        int s = new Calls().secret();                     // private method
        Runnable r = () -> System.out.println("lambda");  // invokedynamic
        System.out.println(t + " " + b + " " + p + " " + q + " " + list.size() + " " + s);
        r.run();
    }
}
// @javap
