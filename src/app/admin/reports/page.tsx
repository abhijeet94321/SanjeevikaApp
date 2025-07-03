'use client';
import { ReportGenerator } from "@/components/report-generator";
import { getProducts, getTransactions } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import React from "react";

export default function ReportsPage() {
    const [salesData, setSalesData] = React.useState('');
    const [groups, setGroups] = React.useState<string[]>([]);
    const [loading, setLoading] = React.useState(true);

    React.useEffect(() => {
        const fetchData = async () => {
            try {
                const products = await getProducts();
                const transactions = await getTransactions();
                const data = { products, transactions };
                setSalesData(JSON.stringify(data, null, 2));

                const productGroups = products.map(p => p.group);
                const transactionGroups = transactions.map(t => t.group);
                const uniqueGroups = [...new Set([...productGroups, ...transactionGroups])].sort();
                setGroups(uniqueGroups);

            } catch (error) {
                console.error("Failed to fetch data for reports:", error);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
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
                        <ReportGenerator salesData={salesData} groups={groups} />
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
