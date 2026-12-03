// @run-on: 21
// @jvm-flags: -XX:+UseBiasedLocking
// @expect-exit: 1
// This JDK does not accept the flag. main does not run.
public class BiasedGone {
    public static void main(String[] args) {
        System.out.println("started");
    }
}
