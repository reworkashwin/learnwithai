public class Circular {

    static class Author {
        static int books = Publisher.authors + 1;
        static { System.out.println("  Author initialized: books = " + books); }
    }

    static class Publisher {
        static int authors = Author.books + 1;
        static { System.out.println("  Publisher initialized: authors = " + authors); }
    }

    public static void main(String[] args) {
        System.out.println("first use: Author.books");
        System.out.println("Author.books = " + Author.books + ", Publisher.authors = " + Publisher.authors);
    }
}
