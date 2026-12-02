import java.util.List;

public class Sugar {

    static String label(String title, int pages) {
        return title + " (" + pages + " pages)";          // string concatenation
    }

    static int total(int[] pages) {
        int sum = 0;
        for (int p : pages) sum += p;                     // enhanced for over an array
        return sum;
    }

    static int count(List<String> titles) {
        int n = 0;
        for (String t : titles) n++;                       // enhanced for over a collection
        return n;
    }

    static int boxing() {
        Integer boxed = 412;                               // autoboxing
        int unboxed = boxed;                               // unboxing
        return unboxed;
    }

    static int shelf(String genre) {
        switch (genre) {                                   // switch on a String
            case "sci-fi": return 1;
            case "classic": return 2;
            default: return 0;
        }
    }

    public static void main(String[] args) {
        System.out.println(label("Dune", 412));
        System.out.println(total(new int[] { 412, 474 }));
        System.out.println(count(List.of("Dune", "Emma", "Ulysses")));
        System.out.println(boxing());
        System.out.println(shelf("classic"));
    }
}
// @javap
