// @run-on: 21
// @javap
public class LabelAndCopy {
    static class Book {
        final String isbn;

        Book(String isbn) {
            this.isbn = isbn;
        }

        @Override
        public String toString() {
            return "Book " + isbn;
        }
    }

    static class Edition extends Book {
        Edition(String isbn) {
            super(isbn);
        }
    }

    static class Slip implements Cloneable {
        final int copies;
        final int[] tags;

        Slip(int copies, int tag) {
            this.copies = copies;
            this.tags = new int[] { tag };
        }

        Slip(Slip other) {
            this(other.copies, other.tags[0]);
        }

        @Override
        public Slip clone() {
            try {
                return (Slip) super.clone();
            } catch (CloneNotSupportedException e) {
                throw new AssertionError(e);
            }
        }

        Slip copy() {
            return new Slip(copies, tags[0]);
        }
    }

    static class Plain {
        @Override
        public Object clone() throws CloneNotSupportedException {
            return super.clone();
        }
    }

    public static void main(String[] args) {
        Book book = new Book("978");
        System.out.println(book);
        Edition edition = new Edition("978");
        System.out.println(edition);
        System.out.println("editionClass=" + edition.getClass().getName());
        System.out.println("editionIsBook=" + (edition instanceof Book));
        System.out.println("editionClassIsBook=" + edition.getClass().getName().equals(Book.class.getName()));

        Slip original = new Slip(12, 7);
        Slip copied = original.copy();
        System.out.println("copySharedTags=" + (copied.tags == original.tags));
        copied.tags[0] = 1;
        System.out.println("originalTagAfterCopy=" + original.tags[0]);

        Slip constructed = new Slip(original);
        System.out.println("ctorSharedTags=" + (constructed.tags == original.tags));

        Slip cloned = original.clone();
        System.out.println("cloneDifferent=" + (cloned != original));
        System.out.println("cloneClass=" + (cloned.getClass() == original.getClass()));
        System.out.println("cloneCopies=" + cloned.copies);
        System.out.println("sharedTags=" + (cloned.tags == original.tags));
        cloned.tags[0] = 99;
        System.out.println("originalTagAfterClone=" + original.tags[0]);

        try {
            new Plain().clone();
            System.out.println("plainClone=returned");
        } catch (CloneNotSupportedException e) {
            System.out.println("plainClone=" + e.getClass().getName());
        }
    }
}
