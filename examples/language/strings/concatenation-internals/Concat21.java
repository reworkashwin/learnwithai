// @run-on: 21
// @javap: -v -c -p
public class Concat21 {
    static String label(String isbn, int copies) {
        return "Book " + isbn + " x" + copies;
    }

    public static void main(String[] args) {
        System.out.println(label("978", 12));
    }
}
