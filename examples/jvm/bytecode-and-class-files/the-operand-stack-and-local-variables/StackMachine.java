public class StackMachine {

    static int area(int width, int height) {
        int a = width * height;
        return a + 1;
    }

    static int max(int x, int y) {
        if (x > y) return x;
        return y;
    }

    static int isLonger(int pagesA, int pagesB) {
        if (pagesA > pagesB) return 1;
        return 0;
    }

    static int sumTo(int n) {
        int sum = 0;
        for (int i = 1; i <= n; i++) sum += i;
        return sum;
    }

    static int factorial(int n) {
        if (n <= 1) return 1;
        return n * factorial(n - 1);
    }

    static long bigProduct(int x, long y) {
        long r = x * y;
        return r;
    }

    public static void main(String[] args) {
        System.out.println("area(5, 3)       = " + area(5, 3));
        System.out.println("max(7, 12)       = " + max(7, 12));
        System.out.println("sumTo(4)         = " + sumTo(4));
        System.out.println("factorial(5)     = " + factorial(5));
        System.out.println("bigProduct(3, 4) = " + bigProduct(3, 4L));
        // Edge cases, also used to test the bytecode stepper:
        System.out.println("max(12, 7)       = " + max(12, 7));
        System.out.println("max(5, 5)        = " + max(5, 5));
        System.out.println("sumTo(0)         = " + sumTo(0));
        System.out.println("sumTo(10)        = " + sumTo(10));
        System.out.println("factorial(1)     = " + factorial(1));
        System.out.println("factorial(12)    = " + factorial(12));
        System.out.println("factorial(13)    = " + factorial(13) + "   (overflow!)");
        System.out.println("area(-3, 4)      = " + area(-3, 4));
        System.out.println("area(50000, 50000) = " + area(50000, 50000) + "   (overflow!)");
        System.out.println("isLonger(500, 412) = " + isLonger(500, 412));
        System.out.println("isLonger(412, 412) = " + isLonger(412, 412));
        System.out.println("bigProduct(100000, 3000000000) = " + bigProduct(100000, 3000000000L));
    }
}
// @javap: -c -v -p
