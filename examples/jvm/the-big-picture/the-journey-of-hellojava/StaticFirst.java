// @run-on: 21
public class StaticFirst {

    static {
        System.out.println("static initializer of StaticFirst");
    }

    public static void main(String[] args) {
        System.out.println("first line of main");
    }
}
