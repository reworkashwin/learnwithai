// @run-on: 21
// @javap
public class GoodShelf {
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
            return isbn.hashCode();
        }
    }

    static int slot(Card card) {
        return Math.floorMod(card.hashCode(), 4);
    }

    public static void main(String[] args) {
        Card a = new Card("978");
        Card b = new Card("978");
        Card[] slots = new Card[4];
        slots[slot(a)] = a;
        Card there = slots[slot(b)];
        System.out.println("hash=" + a.hashCode());
        System.out.println("sameHash=" + (a.hashCode() == b.hashCode()));
        System.out.println("equals=" + a.equals(b));
        System.out.println("found=" + (there != null && there.equals(b)));
    }
}
