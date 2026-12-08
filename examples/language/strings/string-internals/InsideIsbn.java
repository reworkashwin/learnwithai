// @run-on: 21
// @jvm-flags: --add-opens java.base/java.lang=ALL-UNNAMED
// @javap
import java.lang.reflect.Field;

public class InsideIsbn {
    public static void main(String[] args) throws Exception {
        Field coder = String.class.getDeclaredField("coder");
        Field hash = String.class.getDeclaredField("hash");
        Field hashIsZero = String.class.getDeclaredField("hashIsZero");
        coder.setAccessible(true);
        hash.setAccessible(true);
        hashIsZero.setAccessible(true);

        String latin = new String("978");
        String wide = new String("₹");
        System.out.println("latinCoder=" + coder.get(latin));
        System.out.println("wideCoder=" + coder.get(wide));
        System.out.println("latinBytes=" + latin.getBytes(java.nio.charset.StandardCharsets.UTF_8).length);
        System.out.println("beforeHash=" + hash.get(latin));
        System.out.println("hashCode=" + latin.hashCode());
        System.out.println("afterHash=" + hash.get(latin));

        String empty = new String("");
        System.out.println("emptyHash=" + empty.hashCode());
        System.out.println("emptyField=" + hash.get(empty));
        System.out.println("emptyFlag=" + hashIsZero.get(empty));

        String smile = "🙂";
        System.out.println("smileLength=" + smile.length());
        System.out.println("smilePoints=" + smile.codePointCount(0, smile.length()));
        System.out.println("rupeeLength=" + wide.length());
        System.out.println("rupeePoints=" + wide.codePointCount(0, wide.length()));
    }
}
