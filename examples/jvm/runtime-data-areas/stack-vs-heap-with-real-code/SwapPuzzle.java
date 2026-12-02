public class SwapPuzzle {

    static class Book {
        String title;
        Book(String title) { this.title = title; }
    }

    static void swap(Book a, Book b) {
        Book tmp = a;
        a = b;
        b = tmp;
    }

    public static void main(String[] args) {
        Book x = new Book("Dune");
        Book y = new Book("Emma");
        swap(x, y);
        System.out.println(x.title + " " + y.title);
    }
}
