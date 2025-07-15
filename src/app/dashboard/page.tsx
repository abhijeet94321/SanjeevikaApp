
'use server';
import React, { Suspense } from "react";
import { DashboardCard } from "@/components/dashboard-card";
import { getProductsByGroup, getTransactionsByGroup, getUsers } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DollarSign, Wallet, QrCode, TrendingUp } from "lucide-react";
import type { Product, Transaction, User } from "@/lib/data";
import { cookies } from 'next/headers';
import { Skeleton } from "@/components/ui/skeleton";

async function getAuthenticatedUser(): Promise<User | null> {
    const userCookie = cookies().get('verdant-sales-user');
    if (!userCookie) return null;
    
    try {
        const user = JSON.parse(userCookie.value) as User;
        if (!user || !user.id) return null;
        // Fetch the latest user data to ensure it's not stale
        const dbUser = await getUsers();
        return dbUser.find(u => u.id === user.id) || null;
    } catch {
        return null;
    }
}

async function RepStatCards({ user }: { user: User }) {
  if (!user.group) return null;

  const [products, transactions] = await Promise.all([
      getProductsByGroup(user.group),
      getTransactionsByGroup(user.group)
  ]);

  const totalSales = transactions.reduce((sum, t) => sum + t.total, 0);
  const cashSales = transactions.filter(t => t.paymentMethod === 'Cash').reduce((sum, t) => sum + t.total, 0);
  const onlineSales = transactions.filter(t => t.paymentMethod === 'Online').reduce((sum, t) => sum + t.total, 0);
  
  const productSales = transactions.flatMap(t => t.items).reduce((acc, item) => {
    acc[item.productId] = (acc[item.productId] || 0) + item.quantity;
    return acc;
  }, {} as Record<string, number>);

  const topSellingProductId = Object.keys(productSales).length > 0 
    ? Object.keys(productSales).reduce((a, b) => productSales[a] > productSales[b] ? a : b)
    : '';
  const topSellingProduct = products.find(p => p.id === topSellingProductId);
  
  return (
     <>
        <DashboardCard 
          title="Total Sales" 
          value={`₹${totalSales.toFixed(2)}`} 
          description="Your total sales"
          Icon={DollarSign} 
        />
        <DashboardCard 
          title="Cash Sales" 
          value={`₹${cashSales.toFixed(2)}`} 
          description="Your total cash sales"
          Icon={Wallet} 
        />
        <DashboardCard 
          title="Online Sales" 
          value={`₹${onlineSales.toFixed(2)}`} 
          description="Your total online sales" 
          Icon={QrCode} 
        />
        <DashboardCard 
          title="Top Selling Product" 
          value={topSellingProduct?.name || 'N/A'}
          description={topSellingProduct ? `Sold ${productSales[topSellingProductId] || 0} units` : 'No sales yet'}
          Icon={TrendingUp} 
        />
      </>
  )
}

function StatCardsSkeleton() {
  return (
    <>
      <Card><CardHeader><Skeleton className="h-5 w-24" /></CardHeader><CardContent><Skeleton className="h-8 w-32" /><Skeleton className="h-4 w-40 mt-1" /></CardContent></Card>
      <Card><CardHeader><Skeleton className="h-5 w-24" /></CardHeader><CardContent><Skeleton className="h-8 w-32" /><Skeleton className="h-4 w-40 mt-1" /></CardContent></Card>
      <Card><CardHeader><Skeleton className="h-5 w-24" /></CardHeader><CardContent><Skeleton className="h-8 w-32" /><Skeleton className="h-4 w-40 mt-1" /></CardContent></Card>
      <Card><CardHeader><Skeleton className="h-5 w-24" /></CardHeader><CardContent><Skeleton className="h-8 w-32" /><Skeleton className="h-4 w-40 mt-1" /></CardContent></Card>
    </>
  )
}

async function RepRecentActivity({ user }: { user: User }) {
  if (!user.group) return null;
  const transactions = await getTransactionsByGroup(user.group, 10);

  return (
     <Card>
        <CardHeader>
          <CardTitle>Your Recent Activity</CardTitle>
          <CardDescription>A look at your latest sales.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map(t => (
                <TableRow key={t.id}>
                  <TableCell>{new Date(t.date).toLocaleDateString()}</TableCell>
                  <TableCell>{t.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}</TableCell>
                  <TableCell>{t.paymentMethod}</TableCell>
                  <TableCell className="text-right">₹{t.total.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
  )
}

function TableSkeleton() {
    return (
        <Card>
            <CardHeader>
                <CardTitle><Skeleton className="h-7 w-48" /></CardTitle>
                <CardDescription><Skeleton className="h-4 w-64" /></CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                </div>
            </CardContent>
        </Card>
    );
}

export default async function RepDashboard() {
  const user = await getAuthenticatedUser();

  if (!user) return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
    </div>
  );

  return (
    <div className="space-y-6 py-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Suspense fallback={<StatCardsSkeleton />}>
          <RepStatCards user={user} />
        </Suspense>
      </div>

      <Suspense fallback={<TableSkeleton />}>
        <RepRecentActivity user={user} />
      </Suspense>
    </div>
  );
}
