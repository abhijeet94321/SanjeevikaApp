import { products } from "@/lib/data";
import { InventoryTable } from "@/components/inventory-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function InventoryPage() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Product Inventory</CardTitle>
          <CardDescription>Manage your products, view stock levels, and perform actions.</CardDescription>
        </CardHeader>
        <CardContent>
          <InventoryTable initialProducts={products} />
        </CardContent>
      </Card>
    </div>
  );
}
