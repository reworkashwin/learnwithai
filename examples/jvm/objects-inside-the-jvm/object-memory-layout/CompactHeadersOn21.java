// @jvm-flags: -XX:+UnlockExperimentalVMOptions -XX:+UseCompactObjectHeaders
// @expect-exit: 1
public class CompactHeadersOn21 {
    public static void main(String[] args) {
        System.out.println("This line is never reached on JDK 21.");
    }
}
