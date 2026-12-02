// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
import org.openjdk.jol.info.ClassLayout;

public class ReviewLayout {
    static class Review {
        byte stars;
        String text;
        long postedAt;
        int bookId;
        boolean verified;
    }

    public static void main(String[] args) {
        System.out.println(ClassLayout.parseClass(Review.class).toPrintable());
    }
}
