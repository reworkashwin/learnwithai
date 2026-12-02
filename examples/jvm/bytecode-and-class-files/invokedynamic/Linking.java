import java.util.function.Supplier;

public class Linking {

    static Supplier<String> fixed() { return () -> "Dune"; }          // captures nothing
    static Supplier<String> capturing(String t) { return () -> t; }   // captures t

    public static void main(String[] args) {
        Supplier<String> a = fixed(), b = fixed();
        System.out.println("non-capturing, same call site -> same object? " + (a == b));

        Supplier<String> c = capturing("Dune"), d = capturing("Dune");
        System.out.println("capturing, same call site     -> same object? " + (c == d));
        System.out.println("capturing, same call site     -> same class?  " + (c.getClass() == d.getClass()));

        Supplier<String> e = () -> "Dune";                            // same code, different call site
        System.out.println("identical lambda, other site  -> same class as a? " + (e.getClass() == a.getClass()));
        System.out.println(a.get() + " " + c.get() + " " + e.get());
    }
}
// @javap
