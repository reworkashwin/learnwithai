public class StackVsHeap {

    static class Book {
        String title;
        int pages;

        Book(String title, int pages) {
            this.title = title;
            this.pages = pages;
        }
    }

    public static void main(String[] args) {
        int count = 2;
        Book first = new Book("Dune", 412);
        Book second = first;
        second.pages = 500;
        System.out.println(first.pages);

        addPages(first, 10);
        System.out.println(first.pages);

        replace(first);
        System.out.println(first.title);

        bump(count);
        System.out.println(count);
    }

    static void addPages(Book book, int extra) {
        book.pages = book.pages + extra;
    }

    static void replace(Book book) {
        book = new Book("Emma", 474);
    }

    static void bump(int n) {
        n = n + 1;
    }
}
// @javap
