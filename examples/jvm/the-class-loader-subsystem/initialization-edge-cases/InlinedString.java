public class InlinedString {

    static class Limits {
        static final String REGION = "ap-south-1";       // a String constant variable
        static { System.out.println("    -> Limits initialized"); }
    }

    public static void main(String[] args) {
        String region = Limits.REGION;
        System.out.println("region = " + region);
    }
}
// @javap
