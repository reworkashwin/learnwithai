// @nondeterministic: It prints details of the machine and JVM it runs on, so every computer shows something different. That's the point.
// @run-on: 21
public class WhereAmI {

    public static void main(String[] args) {
        System.out.println("Operating system : " + System.getProperty("os.name"));
        System.out.println("CPU architecture : " + System.getProperty("os.arch"));
        System.out.println("JVM              : " + System.getProperty("java.vm.name"));
        System.out.println("JVM vendor       : " + System.getProperty("java.vm.vendor"));
        System.out.println("Java version     : " + System.getProperty("java.runtime.version"));
    }
}
