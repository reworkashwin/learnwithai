// @jvm-flags: -Xlog:gc+metaspace=info
// @stdout-filter: Narrow klass
// @nondeterministic: the base address of the class space is chosen when the JVM reserves memory and can differ between runs
public class NarrowKlass {
    public static void main(String[] args) {
        // Nothing to do: HotSpot logs how it encodes class pointers while it starts up.
    }
}
