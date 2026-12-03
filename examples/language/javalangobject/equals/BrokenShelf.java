// @run-on: 21
// @javap
public class BrokenShelf {
    static class Book {
        final String isbn;

        Book(String isbn) {
            this.isbn = isbn;
        }

        @Override
        public boolean equals(Object other) {
            if (!(other instanceof Book)) return false;
            Book book = (Book) other;
            return isbn.equals(book.isbn);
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
            if (!(other instanceof Signed)) return false;
            Signed signed = (Signed) other;
            return isbn.equals(signed.isbn) && signer.equals(signed.signer);
        }
    }

    public static void main(String[] args) {
        Book plain = new Book("978");
        Signed signed = new Signed("978", "Priya");
        System.out.println("plainEqualsSigned=" + plain.equals(signed));
        System.out.println("signedEqualsPlain=" + signed.equals(plain));
    }
}
