public class SwitchOnNull {

    static int shelf(String genre) {
        switch (genre) {
            case "sci-fi": return 1;
            case "classic": return 2;
            default: return 0;
        }
    }

    public static void main(String[] args) {
        System.out.println("\"sci-fi\".hashCode()  = " + "sci-fi".hashCode());
        System.out.println("\"classic\".hashCode() = " + "classic".hashCode());
        System.out.println("shelf(\"poetry\") = " + shelf("poetry"));
        try {
            shelf(null);
        } catch (NullPointerException e) {
            System.out.println("shelf(null): " + e.getMessage());
        }
    }
}
