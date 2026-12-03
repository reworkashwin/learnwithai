// @run-on: 21
// @javap
import java.lang.reflect.Modifier;
import java.util.TreeSet;

public class BlankBook {
    static class Book {
        final String isbn;
        final int copies;

        Book(String isbn, int copies) {
            this.isbn = isbn;
            this.copies = copies;
        }
    }

    public static void main(String[] args) {
        Book a = new Book("978", 12);
        Book b = new Book("978", 12);
        System.out.println("class=" + a.getClass().getName());
        System.out.println("super=" + a.getClass().getSuperclass().getName());
        System.out.println("same=" + (a == a));
        System.out.println("twins===" + (a == b));
        System.out.println("equalsSelf=" + a.equals(a));
        System.out.println("equalsTwin=" + a.equals(b));
        System.out.println("equalsNull=" + a.equals(null));
        System.out.println("hashIsIdentity=" + (a.hashCode() == System.identityHashCode(a)));
        System.out.println("toStringShape=" + a.toString().startsWith(a.getClass().getName() + "@"));
        System.out.println("twinsToString=" + a.toString().equals(b.toString()));
        TreeSet<String> names = new TreeSet<>();
        for (var method : Object.class.getDeclaredMethods()) {
            if (Modifier.isPublic(method.getModifiers())) names.add(method.getName());
        }
        System.out.println("publicMethods=" + String.join(",", names));
    }
}
