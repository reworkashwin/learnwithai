// @nondeterministic: The timestamp on each class-load line changes between runs. The source phrases and the two printed lines do not.
// @run-on: 21
// @jvm-flags: -Xshare:off -Xmx128m -Xlog:class+load=info:stdout
// @stdout-filter: java\.lang\.Object source|java\.lang\.String source|ShelfReadyUnshared source|^opening-shelf$|^shelf-ready 12$
public class ShelfReadyUnshared {
    static int openingCopies() {
        System.out.println("opening-shelf");
        return 12;
    }

    static final int OPENING_COPIES = openingCopies();

    public static void main(String[] args) {
        System.out.println("shelf-ready " + OPENING_COPIES);
    }
}
