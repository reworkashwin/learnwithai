/** Which instruction javac uses to push the int argument of new Ebook(title, n), for the object-creation simulation's pushInt. */
public class PushIntFixture {

    static class Ebook {
        Ebook(String title, int sizeMb) { }
    }

    public static void main(String[] args) {
        new Ebook("A", 0);
        new Ebook("A", 5);
        new Ebook("A", 6);
        new Ebook("A", 127);
        new Ebook("A", 128);
        new Ebook("A", 32767);
    }
}
// @javap
