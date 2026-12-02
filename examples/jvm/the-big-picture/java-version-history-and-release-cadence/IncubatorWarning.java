// @jvm-flags: --add-modules jdk.incubator.vector
public class IncubatorWarning {
    public static void main(String[] args) {
        Module m = ModuleLayer.boot().findModule("jdk.incubator.vector").orElseThrow();
        System.out.println("module " + m.getName() + " is resolved, so its API can be used");
    }
}
