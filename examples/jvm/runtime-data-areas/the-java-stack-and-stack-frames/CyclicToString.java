import java.util.ArrayList;
import java.util.List;

/** Two objects whose toString() methods call each other: mutual recursion with no base case. */
public class CyclicToString {

    static class Author {
        final String name;
        final List<Book> books = new ArrayList<>();
        Author(String name) { this.name = name; }
        @Override public String toString() { return "Author{" + name + ", books=" + books + "}"; }
    }

    static class Book {
        final String title;
        final Author author;
        Book(String title, Author author) { this.title = title; this.author = author; }
        @Override public String toString() { return "Book{" + title + ", author=" + author + "}"; }
    }

    public static void main(String[] args) {
        Author herbert = new Author("Frank Herbert");
        herbert.books.add(new Book("Dune", herbert));     // Author -> Book -> the same Author: a cycle

        try {
            System.out.println(herbert);
        } catch (StackOverflowError e) {
            System.out.println("StackOverflowError while printing an Author");
            long ours = 0;
            for (StackTraceElement f : e.getStackTrace())
                if (f.getMethodName().equals("toString") && f.getClassName().startsWith("CyclicToString$")) ours++;
            System.out.println("toString() frames of Author and Book in the trace: more than 100? " + (ours > 100));
        }
    }
}
// @run-on: 21
