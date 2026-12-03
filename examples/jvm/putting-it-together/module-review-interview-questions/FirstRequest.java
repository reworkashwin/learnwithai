// @run-on: 21
// @javap

public class FirstRequest {
    static int prepared;

    static {
        prepared = 1;
        System.out.println("catalog ready");
    }

    static int price(int copies) {
        return copies * 40;
    }

    public static void main(String[] args) {
        System.out.println("first " + price(12) + " prepared=" + prepared);
        int sum = 0;
        for (int i = 0; i < 8; i++) sum += price(i);
        System.out.println("steady " + sum);
    }
}
