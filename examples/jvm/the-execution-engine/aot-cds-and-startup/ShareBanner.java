// @run-on: 21
// @jvm-flags: -version
// -version prints the launcher banner and exits. main is not executed.
public class ShareBanner {
    public static void main(String[] args) {
        System.out.println("not-reached");
    }
}
