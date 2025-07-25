
'use client';
import React from 'react';
import { useData } from '@/components/auth-provider';
import { AdminTransactionList } from "@/components/admin-transaction-list";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminTransactionsPage() {
  const { transactions } = useData();

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle>All Transactions</CardTitle>
        <CardDescription>View and manage all sales across all groups. Deleting transactions will restore product stock.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 min-h-0">
        <AdminTransactionList initialTransactions={transactions} />
      </CardContent>
    </Card>
  );
}
