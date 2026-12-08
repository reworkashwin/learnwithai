// @run-on: 21
// @javac-flags: --release 8
// @javap
public class Concat8 {
    static String label(String isbn, int copies) {
        return "Book " + isbn + " x" + copies;
    }

    public static void main(String[] args) {
        System.out.println(label("978", 12));
    }
}
