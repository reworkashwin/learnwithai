// @jvm-flags: --enable-preview --source 21
public class PreviewTemplates {
    public static void main(String[] args) {
        String title = "Dune";
        int pages = 412;
        System.out.println(STR."\{title} has \{pages} pages");
    }
}
