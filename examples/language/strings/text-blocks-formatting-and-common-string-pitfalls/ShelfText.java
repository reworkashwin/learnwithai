// @run-on: 21
// @javap
public class ShelfText {
    public static void main(String[] args) {
        String block = """
                isbn 978
                copies 12
                """;
        System.out.println("---");
        System.out.print(block);
        System.out.println("---");
        System.out.println("lines=" + block.lines().count());
        System.out.println("formatted=" + "Book %s x%d".formatted("978", 12));

        String isbn = "978";
        System.out.println("plusNull=" + (isbn + null));
        String replaced = isbn.replace("8", "9");
        System.out.println("replaced=" + replaced);
        System.out.println("original=" + isbn);
        System.out.println("sub=" + "isbn978".substring(4));
        String a = new String("978");
        String b = new String("978");
        System.out.println("new==" + (a == b));
        System.out.println("newEquals=" + a.equals(b));
    }
}
