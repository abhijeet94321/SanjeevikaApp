'use server';
import { SharedSalesForm } from "@/components/shared-sales-form";
import { getProducts } from "@/lib/db";

export default async function AdminSalesPage() {
    const products = await getProducts();
    const uniqueGroups = [...new Set(products.map(p => p.group))].sort();

    return (
        <div className="py-4">
            <SharedSalesForm allProducts={products} groups={uniqueGroups} />
        </div>
    );
}
