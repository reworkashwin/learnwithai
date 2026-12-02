public class RenameExercise {

    static class Book {
        String title;
        int pages;

        Book(String title, int pages) {
            this.title = title;
            this.pages = pages;
        }
    }

    static void rename(Book b, String newTitle) {
        b.title = newTitle;
        b = new Book("Temp", 1);
        // HERE
    }

    public static void main(String[] args) {
        Book book = new Book("Dune", 412);
        rename(book, "Dune Messiah");
        System.out.println(book.title);
    }
}
