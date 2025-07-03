'use server';
import { ReportGenerator } from "@/components/report-generator";
import { getProducts, getTransactions } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ReportsPage() {
    const [products, transactions] = await Promise.all([
        getProducts(),
        getTransactions()
    ]).catch(error => {
        console.error("Failed to fetch data for reports:", error);
        return [[], []];
    });

    const salesData = JSON.stringify({ products, transactions }, null, 2);

    const productGroups = products.map(p => p.group);
    const transactionGroups = transactions.map(t => t.group);
    const uniqueGroups = [...new Set([...productGroups, ...transactionGroups])].sort();

    return (
        <div className="space-y-4">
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
