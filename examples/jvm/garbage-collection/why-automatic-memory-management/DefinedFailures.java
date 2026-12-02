import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;

/** Memory mistakes that are undefined behavior in C become a defined exception, at the exact line, in Java. */
public class DefinedFailures {
    static final class Book { String title = "Dune"; }
    static final class Cart { Book book; }                        // book is never set: it stays null

    public static void main(String[] args) throws IOException {
        Cart cart = new Cart();
        try {
            System.out.println(cart.book.title);                  // following a reference to nothing
        } catch (NullPointerException e) {
            System.out.println("1. " + e.getMessage());
        }

        int[] stock = new int[3];
        try {
            stock[3] = 7;                                         // one element past the end
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("2. " + e.getMessage());
        }

        BufferedReader reader = new BufferedReader(new InputStreamReader(new ByteArrayInputStream("title,stock".getBytes())));
        reader.close();
        try {
            reader.readLine();                                    // using a resource after closing it
        } catch (IOException e) {
            System.out.println("3. " + e.getMessage());
        }
    }
}
// @javac-flags: -g
