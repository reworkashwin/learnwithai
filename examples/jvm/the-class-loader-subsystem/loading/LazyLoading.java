public class LazyLoading {

    static class Book {
        static { System.out.println(">>   (Book's static block runs)"); }
    }

    static class Ebook { }   // referenced below, but only in a branch that never runs

    public static void main(String[] args) {
        System.out.println(">> main started");
        if (args.length > 99) {
            new Ebook();
        }
        System.out.println(">> about to create the first Book");
        new Book();
        System.out.println(">> creating a second Book");
        new Book();
        System.out.println(">> done");
    }
}
// @run-on: 21
// @jvm-flags: -Xlog:class+load:stdout:none
// @stdout-filter: ^(>>|LazyLoading)
// @javap: -c -v
