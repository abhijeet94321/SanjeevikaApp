'use client';
import { ReportGenerator } from "@/components/report-generator";
import { getProducts, getTransactions } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import React from "react";

export default function ReportsPage() {
    const [salesData, setSalesData] = React.useState('');
    const [loading, setLoading] = React.useState(true);

    React.useEffect(() => {
        const products = getProducts();
        const transactions = getTransactions();
        const data = { products, transactions };
        setSalesData(JSON.stringify(data, null, 2));
        setLoading(false);
    }, []);

    return (
        <div className="space-y-4">
            <Card>
                <CardHeader>
                    <CardTitle>AI Sales Report</CardTitle>
                    <CardDescription>Generate human-readable sales reports for different groups using AI.</CardDescription>
                </CardHeader>
                <CardContent>
                    {loading ? (
                         <div className="flex h-40 w-full items-center justify-center bg-background">
                            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                        </div>
                    ) : (
                        <ReportGenerator salesData={salesData} />
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
