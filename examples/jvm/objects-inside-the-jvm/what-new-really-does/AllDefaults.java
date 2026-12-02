public class AllDefaults {

    static class Base {
        Base() {
            show("seen from Base()");
        }

        void show(String when) { }
    }

    static class Shelf extends Base {
        byte b = 1;
        short s = 2;
        int i = 3;
        long l = 4L;
        float f = 5.5f;
        double d = 6.5;
        char c = 'A';
        boolean open = true;
        String name = "Sci-fi";
        int[] counts = {7};

        @Override void show(String when) {
            System.out.println(when + ":");
            System.out.println("  byte=" + b + " short=" + s + " int=" + i + " long=" + l);
            System.out.println("  float=" + f + " double=" + d + " char=" + (int) c + " boolean=" + open);
            System.out.println("  String=" + name + " int[]=" + (counts == null ? "null" : "[" + counts[0] + "]"));
        }
    }

    public static void main(String[] args) {
        Shelf shelf = new Shelf();
        shelf.show("after new");
    }
}
