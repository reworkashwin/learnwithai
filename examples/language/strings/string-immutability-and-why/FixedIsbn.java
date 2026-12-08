// @run-on: 21
// @javap
public class FixedIsbn {
    public static void main(String[] args) {
        String isbn = "978";
        String grown = isbn.concat("x");
        System.out.println("before=" + isbn);
        System.out.println("grown=" + grown);
        System.out.println("after=" + isbn);
        System.out.println("same=" + (isbn == grown));
        System.out.println("emptySame=" + (isbn == isbn.concat("")));
        System.out.println("hash1=" + isbn.hashCode());
        System.out.println("hash2=" + isbn.hashCode());
        String checked = "clerk";
        boolean open = checked.equals("clerk");
        System.out.println("open=" + open);
        System.out.println("still=" + checked);
    }
}
