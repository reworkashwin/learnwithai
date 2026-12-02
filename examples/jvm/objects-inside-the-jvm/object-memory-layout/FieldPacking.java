// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
import org.openjdk.jol.info.ClassLayout;

public class FieldPacking {
    // Fields declared in a deliberately awkward order.
    static class Listing {
        boolean inStock;
        long isbn13;
        byte edition;
        String title;
        int pages;
        char shelfCode;
        double price;
        short year;
    }

    // Superclass fields come first; a subclass can use the gaps they leave.
    static class Item {
        boolean available;
        long id;
    }

    static class Ebook extends Item {
        short fileVersion;
        String format;
    }

    public static void main(String[] args) {
        System.out.println(ClassLayout.parseClass(Listing.class).toPrintable());
        System.out.println(ClassLayout.parseClass(Item.class).toPrintable());
        System.out.println(ClassLayout.parseClass(Ebook.class).toPrintable());
    }
}
