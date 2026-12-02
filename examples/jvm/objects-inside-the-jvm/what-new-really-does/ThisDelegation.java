public class ThisDelegation {

    static int initializerRuns = 0;

    static class Ebook {
        String title;
        int sizeMb = countRun(1);              // a field initializer with a side effect

        Ebook(String title) {
            this(title, 2);                    // delegate to the other constructor of this class
            System.out.println("  Ebook(String): rest of body, sizeMb=" + sizeMb);
        }

        Ebook(String title, int sizeMb) {
            super();
            System.out.println("  Ebook(String,int): body starts, sizeMb=" + this.sizeMb);
            this.title = title;
            this.sizeMb = sizeMb;
        }

        static int countRun(int v) {
            initializerRuns++;
            return v;
        }
    }

    public static void main(String[] args) {
        System.out.println("new Ebook(\"Emma\"):");
        Ebook e = new Ebook("Emma");
        System.out.println("title=" + e.title + " sizeMb=" + e.sizeMb + ", field initializer ran " + initializerRuns + " time(s)");
    }
}
// @javap
