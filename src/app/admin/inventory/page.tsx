'use client';
import { getProducts, getTransactions } from "@/lib/db";
import { InventoryTable } from "@/components/inventory-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import React from "react";
import type { Product } from "@/lib/data";

type ProductWithSales = Product & { stockSold?: number };

export default function InventoryPage() {
  const [productsWithSales, setProductsWithSales] = React.useState<ProductWithSales[]>([]);
  const [groups, setGroups] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const products = await getProducts();
      const transactions = await getTransactions();
      
      const uniqueGroups = [...new Set(products.map(p => p.group))].sort();
      setGroups(uniqueGroups);

      const productsData = products.map(product => {
        const stockSold = transactions
          .flatMap(t => t.items)
          .filter(item => item.productId === product.id)
          .reduce((sum, item) => sum + item.quantity, 0);
        return { ...product, stockSold };
      });
      setProductsWithSales(productsData);
    } catch (error) {
      console.error("Failed to load inventory data:", error);
    } finally {
      setLoading(false);
    }
  };
  
  React.useEffect(() => {
    loadData();
  }, []);

  if (loading) {
     return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Product Inventory</CardTitle>
          <CardDescription>Manage your products, view stock levels, and perform actions.</CardDescription>
        </CardHeader>
        <CardContent>
          <InventoryTable initialProducts={productsWithSales} onDataChange={loadData} groups={groups} />
        </CardContent>
      </Card>
    </div>
  );
}
