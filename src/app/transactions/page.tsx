
'use client'

import React from 'react';
import { useData, useAuth } from '@/components/auth-provider';
import { RepTransactionList } from "@/components/rep-transaction-list";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function TransactionsPage() {
  const { user } = useAuth();
  const { transactions } = useData();

  if (!user) {
    return (
     <div className="flex h-[calc(100vh-10rem)] w-full items-center justify-center bg-background">
         <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
     </div>
   );
  }

  const repTransactions = user ? transactions.filter(t => t.group === user.group) : [];

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <CardTitle>Transaction History</CardTitle>
        <CardDescription>View all your past sales and filter them as needed.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 min-h-0">
        <RepTransactionList 
          initialTransactions={repTransactions}
          user={user}
        />
      </CardContent>
    </Card>
  );
}
