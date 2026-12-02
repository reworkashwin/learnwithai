/** The same call chain as StackWalk, but this time the innermost method throws. */
public class TraceShape {

    static void checkout(String isbn) { reserve(isbn, 1); }
    static void reserve(String isbn, int copies) { findBook(isbn); }

    static void findBook(String isbn) {
        throw new IllegalStateException("no book with ISBN " + isbn);   // the trace is recorded here
    }

    public static void main(String[] args) {
        try {
            checkout("978-0441013593");
        } catch (IllegalStateException e) {
            e.printStackTrace(System.out);                                // print it like the JVM would
        }
    }
}
// @run-on: 21
