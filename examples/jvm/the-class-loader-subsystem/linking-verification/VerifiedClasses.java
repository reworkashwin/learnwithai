import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class VerifiedClasses {
    record Book(String title, int pages) { }

    public static void main(String[] args) {
        // Uses core classes (String, ArrayList, HashMap: bootstrap loader) and one of its own (Book: app loader).
        List<Book> shelf = new ArrayList<>();
        shelf.add(new Book("Dune", 412));
        Map<String, Integer> pages = new HashMap<>();
        for (Book b : shelf) pages.put(b.title().toUpperCase(), b.pages());
        System.out.println(">> " + pages);
    }
}
// @run-on: 21
// @jvm-flags: -Xlog:class+init=debug:stdout:none
// @stdout-filter: ^(>>|Start class verification)
