import { products, transactions } from "@/lib/data";
import { InventoryTable } from "@/components/inventory-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function InventoryPage() {
  const productsWithSales = products.map(product => {
    const stockSold = transactions
      .flatMap(t => t.items)
      .filter(item => item.productId === product.id)
      .reduce((sum, item) => sum + item.quantity, 0);
    return { ...product, stockSold };
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Product Inventory</CardTitle>
          <CardDescription>Manage your products, view stock levels, and perform actions.</CardDescription>
        </CardHeader>
        <CardContent>
          <InventoryTable initialProducts={productsWithSales} />
        </CardContent>
      </Card>
    </div>
  );
}
