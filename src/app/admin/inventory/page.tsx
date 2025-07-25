
'use client';
import React, { useMemo } from 'react';
import { useData } from '@/components/auth-provider';
import { InventoryTable } from "@/components/inventory-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function InventoryPage() {
  const { products } = useData();
  const uniqueGroups = useMemo(() => [...new Set(products.map(p => p.group))].sort(), [products]);

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader>
          <CardTitle>Product Inventory</CardTitle>
          <CardDescription>Manage your products, view stock levels, and perform actions.</CardDescription>
        </CardHeader>
        <CardContent>
          <InventoryTable initialProducts={products} groups={uniqueGroups} />
        </CardContent>
      </Card>
    </div>
  );
}
