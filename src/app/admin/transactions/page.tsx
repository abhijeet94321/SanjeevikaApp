
'use server';
import { getTransactions } from "@/lib/db";
import { AdminTransactionList } from "@/components/admin-transaction-list";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { revalidatePath } from "next/cache";

export default async function AdminTransactionsPage() {
  
  const transactions = await getTransactions();

  async function handleDataChange() {
    'use server';
    revalidatePath('/admin/transactions');
    revalidatePath('/admin/inventory'); // Also revalidate inventory as stock changes
  }

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle>All Transactions</CardTitle>
        <CardDescription>View and manage all sales across all groups. Deleting transactions will restore product stock.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 min-h-0">
        <AdminTransactionList initialTransactions={transactions} onDataChange={handleDataChange} />
      </CardContent>
    </Card>
  );
}
