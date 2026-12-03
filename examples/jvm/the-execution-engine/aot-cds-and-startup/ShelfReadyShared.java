// @nondeterministic: Timestamps and mapped addresses change between runs. The archive path, the region names, and "shared objects file" are the facts this lesson uses.
// @run-on: 21
// @jvm-flags: -Xmx128m -Xlog:cds=info,class+load=info:stdout
// @stdout-filter: trying to map|Opened archive|UseCompressedOops|Core region alignment|ArchiveRelocationMode|Mapped static\s+region #|max heap size = 128M|relocation delta|optimized module handling|full module graph: enabled|Unmapping region #2|java\.lang\.Object source|java\.lang\.String source|URLClassPath\$FileLoader source|ShelfReadyShared source|^opening-shelf$|^shelf-ready 12$
public class ShelfReadyShared {
    static int openingCopies() {
        System.out.println("opening-shelf");
        return 12;
    }

    static final int OPENING_COPIES = openingCopies();

    public static void main(String[] args) {
        System.out.println("shelf-ready " + OPENING_COPIES);
    }
}
