public class IntegerCache {
    public static void main(String[] args) {
        Integer a = 127, b = 127;      // boxed with Integer.valueOf(127)
        Integer c = 1000, d = 1000;    // boxed with Integer.valueOf(1000)
        System.out.println(a == b);
        System.out.println(c == d);
        System.out.println(c.equals(d));
    }
}
