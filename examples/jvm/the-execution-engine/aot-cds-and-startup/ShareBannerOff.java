// @run-on: 21
// @jvm-flags: -Xshare:off -version
// -version prints the launcher banner and exits. main is not executed.
public class ShareBannerOff {
    public static void main(String[] args) {
        System.out.println("not-reached");
    }
}
