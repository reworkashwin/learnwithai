public class ArrayCast {
    public static void main(String[] args) {
        Object[] things = new String[2];
        String[] titles = (String[]) things;          // fine: the array really is a String[]
        System.out.println("cast 1 ok, class " + titles.getClass().getName());

        Object[] plain = new Object[2];
        try {
            String[] broken = (String[]) plain;       // the array is an Object[], not a String[]
        } catch (ClassCastException e) {
            System.out.println(e.getMessage());
        }
    }
}
