// @javac-flags: --enable-preview --release 21
// @jvm-flags: --enable-preview
// @run-on: 27
// @expect-exit: 1
void main() {
    System.out.println("Compiled with JDK 21 preview features, run on JDK 27");
}
