public class CircularReversed {

    static class Author {
        static int books = Publisher.authors + 1;
        static { System.out.println("  Author initialized: books = " + books); }
    }

    static class Publisher {
        static int authors = Author.books + 1;
        static { System.out.println("  Publisher initialized: authors = " + authors); }
    }

    public static void main(String[] args) {
        System.out.println("first use: Publisher.authors");
        System.out.println("Publisher.authors = " + Publisher.authors + ", Author.books = " + Author.books);
    }
}
