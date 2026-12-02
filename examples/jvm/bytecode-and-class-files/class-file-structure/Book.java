public class Book {
    public static final int MAX_PAGES = 5000;
    private final String title;
    private int pages;

    public Book(String title, int pages) {
        this.title = title;
        this.pages = pages;
    }

    public String title() {
        return title;
    }

    public static void main(String[] args) {
        System.out.println(new Book("Dune", 412).title());
    }
}
// @javap: -v -p
