import java.util.ArrayList;
import java.util.List;

public class JdkClassFromApp {
    public static void main(String[] args) {
        System.out.println(">> main started");
        List<String> shelf = new ArrayList<>();   // `new` names the class java/util/ArrayList
        shelf.add("Dune");
        System.out.println(">> ArrayList's defining loader: " + ArrayList.class.getClassLoader());
        System.out.println(">> this class's defining loader: " + JdkClassFromApp.class.getClassLoader().getName());
    }
}
// @run-on: 21
// @jvm-flags: -Xlog:class+resolve=debug:stdout:none
// @stdout-filter: ^(>>|JdkClassFromApp java\.util\.ArrayList )
// @javap: -c -v
