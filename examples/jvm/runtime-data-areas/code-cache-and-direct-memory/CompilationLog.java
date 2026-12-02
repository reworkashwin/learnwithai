public class CompilationLog {

    static long restock(int shelves) {               // a small method that becomes "hot"
        long books = 0;
        for (int i = 0; i < shelves; i++) books += i % 7;
        return books;
    }

    public static void main(String[] args) {
        long total = 0;
        for (int i = 0; i < 20_000; i++) total += restock(1_000);
        System.out.println("total: " + total);
    }
}
// @run-on: 21
// @jvm-flags: -XX:+PrintCompilation
// @stdout-filter: CompilationLog::restock|^total
// @nondeterministic: compilation timing and IDs vary; the tier sequence (3, then 4) is typical but not guaranteed
// @javap
