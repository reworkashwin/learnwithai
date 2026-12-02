public class VersionInfo {

    public static void main(String[] args) {
        Runtime.Version v = Runtime.version();
        System.out.println("Runtime.version()     : " + v);
        System.out.println("feature release       : " + v.feature());
        System.out.println("interim               : " + v.interim());
        System.out.println("update                : " + v.update());
        System.out.println("java.specification    : " + System.getProperty("java.specification.version"));
        System.out.println("class file version    : " + System.getProperty("java.class.version"));
    }
}
