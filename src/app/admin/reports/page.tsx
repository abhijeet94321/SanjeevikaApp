import { ReportGenerator } from "@/components/report-generator";
import { products, transactions } from "@/lib/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ReportsPage() {
    const salesData = {
        products,
        transactions,
    };

    return (
        <div className="space-y-4">
            <Card>
                <CardHeader>
                    <CardTitle>AI Sales Report</CardTitle>
                    <CardDescription>Generate human-readable sales reports for different groups using AI.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ReportGenerator salesData={JSON.stringify(salesData, null, 2)} />
                </CardContent>
            </Card>
        </div>
    );
}
