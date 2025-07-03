import { SalesForm } from "@/components/sales-form";
import { products } from "@/lib/data";

export default function SalesPage() {
    return (
        <div>
            <SalesForm allProducts={products} />
        </div>
    );
}
