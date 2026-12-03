// @run-on: 21
// @jvm-flags: -XX:AOTCache=app.aot
// @expect-exit: 1
// JDK 21.0.11 does not recognise the Leyden AOT-cache flag. main is not executed.
public class AotCacheRejected {
    public static void main(String[] args) {
        System.out.println("not-reached");
    }
}
