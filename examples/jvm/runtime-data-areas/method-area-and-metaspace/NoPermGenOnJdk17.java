public class NoPermGenOnJdk17 {
    public static void main(String[] args) {
        System.out.println("never printed: JDK 17 refuses to start too");
    }
}
// @javac-flags: --release 17
// @run-on: 17
// @jvm-flags: -XX:MaxPermSize=64m
// @expect-exit: 1
