
'use server';
import { getProducts, getTransactions } from "@/lib/db";
import { InventoryTable } from "@/components/inventory-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Product } from "@/lib/data";
import { revalidatePath } from "next/cache";

export default async function InventoryPage() {
  
  const loadData = async () => {
    const products = await getProducts();
    const uniqueGroups = [...new Set(products.map(p => p.group))].sort();
    return { products, groups: uniqueGroups };
  };
  
  const { products, groups } = await loadData();

  async function handleDataChange() {
    'use server';
    revalidatePath('/admin/inventory');
  }

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader>
          <CardTitle>Product Inventory</CardTitle>
          <CardDescription>Manage your products, view stock levels, and perform actions.</CardDescription>
        </CardHeader>
        <CardContent>
          <InventoryTable initialProducts={products} onDataChange={handleDataChange} groups={groups} />
        </CardContent>
      </Card>
    </div>
  );
}
