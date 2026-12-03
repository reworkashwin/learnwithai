// @run-on: 21
public class ShelfReady {
    static int openingCopies() {
        System.out.println("opening-shelf");
        return 12;
    }

    static final int OPENING_COPIES = openingCopies();

    public static void main(String[] args) {
        System.out.println("shelf-ready " + OPENING_COPIES);
    }
}
