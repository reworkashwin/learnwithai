public class ReturnInstead {

    static class Book {
        String title;
        int pages;

        Book(String title, int pages) {
            this.title = title;
            this.pages = pages;
        }

        Book(Book other) {                    // copy constructor: a new, independent object
            this(other.title, other.pages);
        }
    }

    static Book blankBook() {
        return new Book("Untitled", 0);       // hand the new object back to the caller
    }

    public static void main(String[] args) {
        Book original = new Book("Dune", 412);

        Book draft = new Book(original);      // a real copy this time
        draft.pages = 500;
        System.out.println(original.pages + " vs " + draft.pages);

        original = blankBook();               // the caller rebinds its own variable
        System.out.println(original.title);
    }
}
