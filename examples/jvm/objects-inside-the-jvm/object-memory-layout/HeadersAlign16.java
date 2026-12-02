// @run-on: 21
// @deps: jol
// @jvm-flags: -Djol.skipHotspotSAAttach=true -Djol.skipDynamicAttach=true -XX:ObjectAlignmentInBytes=16
// @stdout-filter: ^([^#]|#[^ ]|# [^W]|$)
import org.openjdk.jol.info.ClassLayout;
import org.openjdk.jol.vm.VM;

public class HeadersAlign16 {
    static class Book {
        String title;
        int pages;
        boolean inStock;
    }

    public static void main(String[] args) {
        System.out.println(VM.current().details());
        System.out.println(ClassLayout.parseClass(Object.class).toPrintable());
        System.out.println(ClassLayout.parseClass(Book.class).toPrintable());
    }
}
