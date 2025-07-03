'use server';
import { getProducts, getTransactions } from "@/lib/db";
import { InventoryTable } from "@/components/inventory-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Product } from "@/lib/data";
import { revalidatePath } from "next/cache";

type ProductWithSales = Product & { stockSold?: number };

export default async function InventoryPage() {
  
  const loadData = async () => {
    try {
      const products = await getProducts();
      const transactions = await getTransactions();
      
      const uniqueGroups = [...new Set(products.map(p => p.group))].sort();

      const productsData: ProductWithSales[] = products.map(product => {
        const stockSold = transactions
          .flatMap(t => t.items)
          .filter(item => item.productId === product.id)
          .reduce((sum, item) => sum + item.quantity, 0);
        return { ...product, stockSold };
      });
      return { productsWithSales: productsData, groups: uniqueGroups };
    } catch (error) {
      console.error("Failed to load inventory data:", error);
      return { productsWithSales: [], groups: [] };
    }
  };
  
  const { productsWithSales, groups } = await loadData();

  async function handleDataChange() {
    'use server';
    revalidatePath('/admin/inventory');
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Product Inventory</CardTitle>
          <CardDescription>Manage your products, view stock levels, and perform actions.</CardDescription>
        </CardHeader>
        <CardContent>
          <InventoryTable initialProducts={productsWithSales} onDataChange={handleDataChange} groups={groups} />
        </CardContent>
      </Card>
    </div>
  );
}
