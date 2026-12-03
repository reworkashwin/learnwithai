// @run-on: 21
// @javap
// @nondeterministic: whether the two identity hash codes are equal. found compares those ints, not a slot
public class HashShelf {
    static class Card {
        final String isbn;

        Card(String isbn) {
            this.isbn = isbn;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) return true;
            if (other == null || other.getClass() != getClass()) return false;
            return isbn.equals(((Card) other).isbn);
        }

        @Override
        public int hashCode() {
            return System.identityHashCode(this);
        }
    }

    static final class Shelf {
        int hash;
        Card card;

        void put(Card card) {
            this.hash = card.hashCode();
            this.card = card;
        }

        boolean found(Card look) {
            return card != null && hash == look.hashCode() && card.equals(look);
        }
    }

    public static void main(String[] args) {
        Card c = new Card("978");
        Card d = new Card("978");
        Shelf shelf = new Shelf();
        shelf.put(c);
        System.out.println("equals=" + c.equals(d));
        System.out.println("hashIsIdentity=" + (c.hashCode() == System.identityHashCode(c)));
        System.out.println("sameHash=" + (c.hashCode() == d.hashCode()));
        System.out.println("found=" + shelf.found(d));
    }
}
