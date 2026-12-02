public class NoPermGen {
    public static void main(String[] args) {
        System.out.println("never printed: the JVM refuses to start");
    }
}
// @run-on: 21
// @jvm-flags: -XX:MaxPermSize=64m
// @expect-exit: 1
