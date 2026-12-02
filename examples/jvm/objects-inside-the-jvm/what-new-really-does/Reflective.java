import java.lang.reflect.Constructor;

public class Reflective {

    static class Book {
        String title = "untitled";

        Book() {
            System.out.println("  Book() runs, title=" + title);
        }

        Book(String title) {
            this();
            this.title = title;
            System.out.println("  Book(String) runs, title=" + this.title);
        }
    }

    static abstract class Item { }

    public static void main(String[] args) throws Exception {
        System.out.println("Constructor.newInstance(\"Dune\"):");
        Constructor<Book> withTitle = Book.class.getDeclaredConstructor(String.class);
        Book b = withTitle.newInstance("Dune");
        System.out.println("  got a Book titled " + b.title);

        System.out.println("an abstract class:");
        try {
            Item.class.getDeclaredConstructor().newInstance();
        } catch (InstantiationException e) {
            System.out.println("  " + e);
        }
    }
}
