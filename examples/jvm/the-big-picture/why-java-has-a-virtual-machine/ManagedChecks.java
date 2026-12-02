// @javac-flags: -g
public class ManagedChecks {

    record Book(String title) {}

    public static void main(String[] args) {
        Book missing = null;
        try {
            System.out.println(missing.title());        // no object behind the reference
        } catch (NullPointerException e) {
            System.out.println("NullPointerException: " + e.getMessage());
        }

        Object thing = "Dune";                           // really a String
        try {
            Book book = (Book) thing;                    // pretend it's a Book
            System.out.println(book.title());
        } catch (ClassCastException e) {
            System.out.println("ClassCastException: " + e.getMessage());
        }
    }
}
