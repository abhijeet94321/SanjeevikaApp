'use server';
import { SharedSalesForm } from "@/components/shared-sales-form";
import { getProducts } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";

export default async function AdminSalesPage() {
    const products = await getProducts();
    const uniqueGroups = [...new Set(products.map(p => p.group))].sort();

    return (
        <div className="py-4">
            <Card>
                <CardContent className="p-0">
                    <SharedSalesForm allProducts={products} groups={uniqueGroups} />
                </CardContent>
            </Card>
        </div>
    );
}
