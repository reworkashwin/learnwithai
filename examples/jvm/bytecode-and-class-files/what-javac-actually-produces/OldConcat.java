// @javac-flags: -XDstringConcat=inline
public class OldConcat {
    static String label(String title, int pages) {
        return title + " (" + pages + " pages)";
    }
    public static void main(String[] args) {
        System.out.println(label("Dune", 412));
    }
}
// @javap
