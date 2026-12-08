// @run-on: 21
// @javap
public class ShelfPool {
    public static void main(String[] args) {
        String a = "978";
        String b = "978";
        String c = new String("978");
        String d = c.intern();
        String built = new String("97") + "8";
        System.out.println("literals==" + (a == b));
        System.out.println("new==" + (a == c));
        System.out.println("newEquals=" + a.equals(c));
        System.out.println("intern==" + (a == d));
        System.out.println("built==" + (a == built));
        System.out.println("builtIntern==" + (a == built.intern()));
        System.out.println("class=" + a.getClass().getName());
    }
}
