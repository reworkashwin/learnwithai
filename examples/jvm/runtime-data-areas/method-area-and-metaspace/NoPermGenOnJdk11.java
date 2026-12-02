public class NoPermGenOnJdk11 {
    public static void main(String[] args) {
        System.out.println("JDK " + Runtime.version().feature() + " started anyway: the PermGen flag was ignored");
    }
}
// @javac-flags: --release 11
// @run-on: 11
// @jvm-flags: -XX:MaxPermSize=64m
