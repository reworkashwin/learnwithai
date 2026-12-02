public class StringConstants {

    static class Catalog { static String featured() { return "Dune"; } }   // another class, its own constant pool

    public static void main(String[] args) {
        String a = "Dune";                         // ldc: a string constant from this class's run-time constant pool
        String b = Catalog.featured();             // ldc in a different class, same characters
        String c = new String("Dune");             // a brand-new String object on the heap

        System.out.println("a == b          : " + (a == b));
        System.out.println("a == c          : " + (a == c));
        System.out.println("a == c.intern() : " + (a == c.intern()));
    }
}
// @run-on: 21
// @javap
