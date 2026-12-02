import java.io.DataInputStream;
import java.io.InputStream;

public class ClassFileHeader {

    public static void main(String[] args) throws Exception {
        // Read the first 8 bytes of a real .class file: java/lang/String.class from this JDK.
        try (InputStream raw = String.class.getResourceAsStream("String.class");
             DataInputStream in = new DataInputStream(raw)) {
            int magic = in.readInt();
            int minor = in.readUnsignedShort();
            int major = in.readUnsignedShort();
            System.out.printf("magic number : 0x%08X%n", magic);
            System.out.println("major.minor  : " + major + "." + minor);
        }
    }
}
