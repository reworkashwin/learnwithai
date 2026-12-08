// @run-on: 21
// @javap
public class ShelfBuilder {
    public static void main(String[] args) {
        StringBuilder builder = new StringBuilder();
        System.out.println("start=" + builder.capacity());
        builder.append("0123456789abcdef");
        System.out.println("full=" + builder.capacity());
        System.out.println("len16=" + builder.length());
        builder.append("x");
        System.out.println("grown=" + builder.capacity());
        System.out.println("len17=" + builder.length());

        StringBuilder wide = new StringBuilder();
        wide.append("0123456789abcdef");
        wide.append("₹");
        System.out.println("rupeeCap=" + wide.capacity());
        System.out.println("rupeeLen=" + wide.length());

        StringBuffer buffer = new StringBuffer();
        buffer.append("978");
        System.out.println("buffer=" + buffer);
        System.out.println("sameText=" + builder.toString().startsWith("0123456789abcdef"));
    }
}
