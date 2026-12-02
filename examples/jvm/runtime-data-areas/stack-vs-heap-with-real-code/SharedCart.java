public class SharedCart {

    public static void main(String[] args) {
        String[] priyaCart = { "Dune", "Emma" };
        String[] rahulCart = priyaCart;          // "start Rahul with the same books"

        rahulCart[1] = "Ulysses";                // Rahul swaps one book

        System.out.println("Priya: " + String.join(", ", priyaCart));
        System.out.println("Rahul: " + String.join(", ", rahulCart));

        String[] fixedCart = priyaCart.clone();  // a real, separate array
        fixedCart[0] = "Beloved";

        System.out.println("Priya: " + String.join(", ", priyaCart));
        System.out.println("Fixed: " + String.join(", ", fixedCart));
    }
}
