
'use server'

import { getTransactions, getUsers } from "@/lib/db";
import { RepTransactionList } from "@/components/rep-transaction-list";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { revalidatePath } from "next/cache";
import { cookies } from 'next/headers';
import type { User } from '@/lib/data';


async function getAuthenticatedUser(): Promise<User | null> {
    const userCookie = cookies().get('verdant-sales-user');
    if (!userCookie) return null;
    
    try {
        const user = JSON.parse(userCookie.value) as User;
        if (!user || !user.id) return null;
        // Fetch the latest user data to ensure it's not stale
        const dbUsers = await getUsers();
        return dbUsers.find(u => u.id === user.id) || null;
    } catch {
        return null;
    }
}


export default async function TransactionsPage() {
  const [user, transactions] = await Promise.all([
      getAuthenticatedUser(),
      getTransactions()
  ]);

  if (!user) {
    return (
     <div className="flex h-[calc(100vh-10rem)] w-full items-center justify-center bg-background">
         <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
     </div>
   );
  }

  const repTransactions = user ? transactions.filter(t => t.group === user.group) : [];

  async function handleDataChange() {
    'use server';
    revalidatePath('/transactions');
    revalidatePath('/dashboard');
  }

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
          onDataChange={handleDataChange}
        />
      </CardContent>
    </Card>
  );
}
