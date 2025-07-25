
'use client';
import React, { useMemo, Suspense } from "react";
import { useAuth, useData } from "@/components/auth-provider";
import { DashboardCard } from "@/components/dashboard-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DollarSign, Wallet, QrCode, TrendingUp } from "lucide-react";
import type { User } from "@/lib/data";
import { Skeleton } from "@/components/ui/skeleton";

function RepStatCards({ user }: { user: User }) {
  const { products, transactions } = useData();

  const { totalSales, cashSales, onlineSales, topSellingProduct, topSellingProductSales } = useMemo(() => {
    if (!user.group) return { totalSales: 0, cashSales: 0, onlineSales: 0, topSellingProduct: null, topSellingProductSales: 0 };
    
    const groupProducts = products.filter(p => p.group === user.group);
    const groupTransactions = transactions.filter(t => t.group === user.group);

    const totalSales = groupTransactions.reduce((sum, t) => sum + t.total, 0);
    const cashSales = groupTransactions.filter(t => t.paymentMethod === 'Cash').reduce((sum, t) => sum + t.total, 0);
    const onlineSales = groupTransactions.filter(t => t.paymentMethod === 'Online').reduce((sum, t) => sum + t.total, 0);
    
    const productSales = groupTransactions.flatMap(t => t.items).reduce((acc, item) => {
      acc[item.productId] = (acc[item.productId] || 0) + item.quantity;
      return acc;
    }, {} as Record<string, number>);

    const topSellingProductId = Object.keys(productSales).length > 0 
      ? Object.keys(productSales).reduce((a, b) => productSales[a] > productSales[b] ? a : b)
      : '';
    const topSellingProduct = groupProducts.find(p => p.id === topSellingProductId);

    return {
      totalSales,
      cashSales,
      onlineSales,
      topSellingProduct,
      topSellingProductSales: topSellingProductId ? productSales[topSellingProductId] : 0,
    };
  }, [user, products, transactions]);
  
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
          description={topSellingProduct ? `Sold ${topSellingProductSales || 0} units` : 'No sales yet'}
          Icon={TrendingUp} 
        />
      </>
  )
}

function RepRecentActivity({ user }: { user: User }) {
  const { transactions } = useData();

  const recentTransactions = useMemo(() => {
    if (!user.group) return [];
    return transactions
      .filter(t => t.group === user.group)
      .slice(0, 10);
  }, [user, transactions]);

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
              {recentTransactions.map(t => (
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

function StatCardsSkeleton() {
    return (
        <>
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <Skeleton className="h-4 w-[100px]" />
                      <Skeleton className="h-4 w-4" />
                  </CardHeader>
                  <CardContent>
                      <Skeleton className="h-8 w-[150px] mb-2" />
                      <Skeleton className="h-3 w-full" />
                  </CardContent>
              </Card>
            ))}
        </>
    )
}

function TableSkeleton() {
    return (
        <Card>
            <CardHeader>
                <Skeleton className="h-6 w-[200px]" />
                <Skeleton className="h-4 w-full mt-1" />
            </CardHeader>
            <CardContent>
                <div className="space-y-2">
                    {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
            </CardContent>
        </Card>
    );
}

export default function RepDashboard() {
  const { user } = useAuth();
  const { loading } = useData();

  if (!user) {
    return (
        <div className="flex h-screen w-full items-center justify-center bg-background">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
        </div>
    );
  }

  return (
    <div className="space-y-6 py-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Suspense fallback={<StatCardsSkeleton />}>
          {!loading && <RepStatCards user={user} />}
          {loading && <StatCardsSkeleton />}
        </Suspense>
      </div>
      <Suspense fallback={<TableSkeleton />}>
        {!loading && <RepRecentActivity user={user} />}
        {loading && <TableSkeleton />}
      </Suspense>
    </div>
  );
}
