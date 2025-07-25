
'use client';
import React, { useMemo } from 'react';
import { useData } from "@/components/auth-provider";
import { ReportGenerator } from "@/components/report-generator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ReportsPage() {
    const { products, transactions } = useData();

    const salesData = useMemo(() => JSON.stringify({ products, transactions }, null, 2), [products, transactions]);

    const uniqueGroups = useMemo(() => {
        const productGroups = products.map(p => p.group);
        const transactionGroups = transactions.map(t => t.group);
        return [...new Set([...productGroups, ...transactionGroups])].sort();
    }, [products, transactions]);


    return (
        <div className="space-y-4 py-4">
            <Card>
                <CardHeader>
                    <CardTitle>AI Sales Report</CardTitle>
                    <CardDescription>Generate human-readable sales reports for different groups using AI.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ReportGenerator salesData={salesData} groups={uniqueGroups} />
                </CardContent>
            </Card>
        </div>
    );
}
