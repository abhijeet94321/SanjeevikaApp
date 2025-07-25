
'use client';
import React, { useMemo } from 'react';
import { useData } from "@/components/auth-provider";
import { SharedSalesForm } from "@/components/shared-sales-form";

export default function SalesPage() {
    const { products } = useData();
    const uniqueGroups = useMemo(() => [...new Set(products.map(p => p.group))].sort(), [products]);

    return (
        <div className="py-4">
            <SharedSalesForm allProducts={products} groups={uniqueGroups} />
        </div>
    );
}
