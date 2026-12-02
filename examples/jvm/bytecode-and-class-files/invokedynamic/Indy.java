import java.util.function.Function;

public class Indy {

    static String label(String title, int pages) {
        return title + " has " + pages + " pages";
    }

    public static void main(String[] args) {
        Function<String, Integer> length = s -> s.length();
        System.out.println(label("Dune", 412));
        System.out.println(length.apply("Bookshelf"));

        Class<?> lambdaClass = length.getClass();
        System.out.println("lambda object is a hidden class: " + lambdaClass.isHidden());
        System.out.println("it implements Function: " + (length instanceof Function));
        System.out.println("its simple name starts with: " + lambdaClass.getSimpleName().replaceAll("/.*", "/…"));
        try {
            Class.forName(lambdaClass.getName());           // look the hidden class up by its own name
            System.out.println("Class.forName found it");
        } catch (ClassNotFoundException e) {
            System.out.println("Class.forName(its name) throws ClassNotFoundException");
        }
    }
}
// @javap: -c -v -p
