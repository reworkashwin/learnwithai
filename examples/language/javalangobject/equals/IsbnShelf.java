// @run-on: 21
// @javap
public class IsbnShelf {
    static class Book {
        final String isbn;

        Book(String isbn) {
            this.isbn = isbn;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (other == null || other.getClass() != getClass()) return false;
            return isbn.equals(((Book) other).isbn);
        }
    }

    static class Signed extends Book {
        final String signer;

        Signed(String isbn, String signer) {
            super(isbn);
            this.signer = signer;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (other == null || other.getClass() != getClass()) return false;
            Signed signed = (Signed) other;
            return isbn.equals(signed.isbn) && signer.equals(signed.signer);
        }
    }

    public static void main(String[] args) {
        Book a = new Book("978");
        Book b = new Book("978");
        Book c = new Book("979");
        Book d = new Book("978");
        System.out.println("===" + (a == b));
        System.out.println("equals=" + a.equals(b));
        System.out.println("reverse=" + b.equals(a));
        System.out.println("self=" + a.equals(a));
        System.out.println("bEqualsD=" + b.equals(d));
        System.out.println("aEqualsD=" + a.equals(d));
        System.out.println("again=" + a.equals(b));
        System.out.println("otherIsbn=" + a.equals(c));
        System.out.println("null=" + a.equals(null));
        System.out.println("string=" + a.equals("978"));
        Signed signed = new Signed("978", "Priya");
        System.out.println("bookVsSigned=" + a.equals(signed));
        System.out.println("signedVsBook=" + signed.equals(a));
    }
}
