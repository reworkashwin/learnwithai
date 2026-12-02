/** An exception travels down the stack: every frame it passes through is destroyed. */
public class Unwind {

    static void checkout(String isbn) {
        try {
            reserve(isbn);
            System.out.println("checkout: reserved!");           // never runs
        } finally {
            System.out.println("checkout: finally runs, then this frame is discarded");
        }
    }

    static void reserve(String isbn) {
        try {
            findBook(isbn);
            System.out.println("reserve: found it");             // never runs
        } finally {
            System.out.println("reserve: finally runs, then this frame is discarded");
        }
    }

    static void findBook(String isbn) {
        System.out.println("findBook: frames on the stack = " + StackWalker.getInstance().walk(s -> s.count()));
        throw new IllegalStateException("no book with ISBN " + isbn);
    }

    public static void main(String[] args) {
        try {
            checkout("978-0000000000");
        } catch (IllegalStateException e) {
            System.out.println("main caught: " + e.getMessage());
            System.out.println("main: frames on the stack = " + StackWalker.getInstance().walk(s -> s.count()));
        }
    }
}
// @run-on: 21
