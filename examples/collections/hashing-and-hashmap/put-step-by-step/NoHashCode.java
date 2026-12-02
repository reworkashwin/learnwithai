import java.util.HashMap;
import java.util.Map;

public class NoHashCode {

    // Forgot to override equals() and hashCode(): it inherits Object's versions,
    // which compare identity (is it the very same object?).
    static class Isbn {
        final String value;
        Isbn(String value) { this.value = value; }
        @Override public String toString() { return value; }
    }

    public static void main(String[] args) {
        Map<Isbn, String> titles = new HashMap<>();
        titles.put(new Isbn("978-0441013593"), "Dune");
        titles.put(new Isbn("978-0441013593"), "Dune (again?)");

        System.out.println("size = " + titles.size());
        System.out.println("lookup = " + titles.get(new Isbn("978-0441013593")));
    }
}
