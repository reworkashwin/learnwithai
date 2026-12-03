// @run-on: 21
// @javap
public class ShelfPrice {
    static int total(int copies, int price) {
        return copies * price;
    }

    public static void main(String[] args) {
        System.out.println(total(12, 40));
    }
}
