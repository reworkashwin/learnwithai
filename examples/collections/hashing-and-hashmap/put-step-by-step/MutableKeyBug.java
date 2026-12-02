import java.util.HashMap;
import java.util.Map;
import java.util.Objects;

public class MutableKeyBug {

    // A key class whose hashCode depends on a field that can change.
    static class BookId {
        String isbn;

        BookId(String isbn) { this.isbn = isbn; }

        @Override public boolean equals(Object o) {
            return o instanceof BookId other && Objects.equals(isbn, other.isbn);
        }

        @Override public int hashCode() { return Objects.hashCode(isbn); }
    }

    public static void main(String[] args) {
        Map<BookId, String> stock = new HashMap<>();
        BookId id = new BookId("978-0441013593");
        stock.put(id, "12 copies");

        System.out.println("Before change: " + stock.get(id));

        id.isbn = "978-0441013594";     // someone "fixes a typo" in the key object

        System.out.println("After change:  " + stock.get(id));
        System.out.println("Still stored?  size = " + stock.size());
        System.out.println("Old ISBN works? " + stock.get(new BookId("978-0441013593")));
    }
}
