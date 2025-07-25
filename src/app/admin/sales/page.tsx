
'use client';
import React, { useMemo } from 'react';
import { useData } from "@/components/auth-provider";
import { SharedSalesForm } from "@/components/shared-sales-form";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminSalesPage() {
    const { products } = useData();
    const uniqueGroups = useMemo(() => [...new Set(products.map(p => p.group))].sort(), [products]);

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
