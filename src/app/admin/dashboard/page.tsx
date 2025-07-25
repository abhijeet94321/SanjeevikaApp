
'use client';

import React, { useMemo, Suspense } from 'react';
import { useData } from "@/components/auth-provider";
import { DashboardCard } from "@/components/dashboard-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Wallet, QrCode, TrendingUp, Turtle, Hourglass } from "lucide-react";
import { ExpiryAlert } from "@/components/expiry-alert";
import { formatDistanceToNow } from 'date-fns';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';

function StatCards() {
  const { products, transactions } = useData();

  const { totalSales, cashSales, onlineSales, topSellingProduct, topSellingProductSales } = useMemo(() => {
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

    return {
      totalSales,
      cashSales,
      onlineSales,
      topSellingProduct,
      topSellingProductSales: topSellingProductId ? productSales[topSellingProductId] : 0,
    };
  }, [products, transactions]);

  return (
    <>
      <DashboardCard 
        title="Total Sales" 
        value={`₹${totalSales.toFixed(2)}`} 
        description="Lifetime sales across all groups"
        Icon={DollarSign} 
      />
      <DashboardCard 
        title="Cash Sales" 
        value={`₹${cashSales.toFixed(2)}`} 
        description="Total sales made via cash"
        Icon={Wallet} 
      />
      <DashboardCard 
        title="Online Sales" 
        value={`₹${onlineSales.toFixed(2)}`}
        description="Total sales made online" 
        Icon={QrCode} 
      />
      <DashboardCard 
        title="Top Selling Product" 
        value={topSellingProduct?.name || 'N/A'}
        description={topSellingProduct ? `Sold ${topSellingProductSales || 0} units` : 'No sales yet'} 
        Icon={TrendingUp} 
      />
    </>
  );
}

function PendingTransactionsTable() {
    const { transactions } = useData();
    const pendingTransactions = useMemo(() => 
        transactions
            .filter(t => t.paymentMethod === 'Pending')
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    , [transactions]);

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Pending Transactions</CardTitle>
                <CardDescription>Sales awaiting payment confirmation. Oldest are shown first.</CardDescription>
              </div>
               <Button asChild variant="outline" size="sm">
                  <Link href="/admin/transactions">View All</Link>
              </Button>
            </CardHeader>
            <CardContent>
            {pendingTransactions.length > 0 ? (
              <Table>
                  <TableHeader>
                  <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Group</TableHead>
                      <TableHead>Buyer</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                  </TableHeader>
                  <TableBody>
                  {pendingTransactions.map(t => (
                      <TableRow key={t.id}>
                      <TableCell>{new Date(t.date).toLocaleDateString()}</TableCell>
                      <TableCell>
                          <Badge variant="outline">{t.group}</Badge>
                      </TableCell>
                      <TableCell>{t.buyerName}</TableCell>
                      <TableCell className="text-right">₹{t.total.toFixed(2)}</TableCell>
                      </TableRow>
                  ))}
                  </TableBody>
              </Table>
            ) : (
                <div className="text-center text-muted-foreground py-10">
                    <Hourglass className="h-8 w-8 mx-auto mb-2" />
                    <p>No pending transactions found.</p>
                </div>
            )}
            </CardContent>
        </Card>
    );
}

function SlowMovingProducts() {
    const { products, transactions } = useData();

    const slowMovingProducts = useMemo(() => {
        const now = new Date();
        const lastSaleDateMap = new Map<string, string>();
        transactions.forEach(t => {
            t.items.forEach(item => {
                if (!lastSaleDateMap.has(item.productId) || new Date(t.date) > new Date(lastSaleDateMap.get(item.productId)!)) {
                    lastSaleDateMap.set(item.productId, t.date);
                }
            });
        });

        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(now.getDate() - 90);

        return products
            .map(p => ({
                ...p,
                lastSold: lastSaleDateMap.get(p.id)
            }))
            .filter(p => !p.lastSold || new Date(p.lastSold) < ninetyDaysAgo)
            .sort((a, b) => {
                if (!a.lastSold) return -1;
                if (!b.lastSold) return 1;
                return new Date(a.lastSold).getTime() - new Date(b.lastSold).getTime();
            })
            .slice(0, 5);
    }, [products, transactions]);

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center gap-2">
                    <Turtle className="h-5 w-5 text-muted-foreground" />
                    <CardTitle>Slow-Moving Products</CardTitle>
                </div>
                <CardDescription>Products that haven't sold in over 90 days.</CardDescription>
            </CardHeader>
            <CardContent>
                 {slowMovingProducts.length > 0 ? (
                    <div className="space-y-3">
                    {slowMovingProducts.map(p => (
                        <div key={p.id} className="flex items-center justify-between">
                            <div>
                                <p className="font-medium">{p.name}</p>
                                <p className="text-sm text-muted-foreground">
                                    {p.lastSold 
                                        ? `Last sold ${formatDistanceToNow(new Date(p.lastSold), { addSuffix: true })}`
                                        : 'Never sold'
                                    }
                                </p>
                            </div>
                            <Badge variant="secondary">{p.stock} in stock</Badge>
                        </div>
                    ))}
                    </div>
                ) : (
                    <div className="text-center text-muted-foreground py-6">
                        <p>No slow-moving products found. Great job!</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

function ExpiryAlertLoader() {
  const { products } = useData();
  const expiringProducts = useMemo(() => {
    const now = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(now.getDate() + 30);

    return products.flatMap(p => 
        p.batches
            .filter(b => {
                if (!b.expiryDate) return false;
                const expiryDate = new Date(b.expiryDate);
                return expiryDate > now && expiryDate <= thirtyDaysFromNow;
            })
            .map(b => ({
                productName: p.name,
                quantity: b.quantity,
                expiryDate: b.expiryDate
            }))
    );
  }, [products]);

  return <ExpiryAlert expiringProducts={expiringProducts} />;
}

function StatCardsSkeleton() {
    return (
        <>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <Skeleton className="h-4 w-[100px]" />
                    <Skeleton className="h-4 w-4" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-8 w-[150px] mb-2" />
                    <Skeleton className="h-3 w-full" />
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <Skeleton className="h-4 w-[100px]" />
                    <Skeleton className="h-4 w-4" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-8 w-[150px] mb-2" />
                    <Skeleton className="h-3 w-full" />
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <Skeleton className="h-4 w-[100px]" />
                    <Skeleton className="h-4 w-4" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-8 w-[150px] mb-2" />
                    <Skeleton className="h-3 w-full" />
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <Skeleton className="h-4 w-[100px]" />
                    <Skeleton className="h-4 w-4" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-8 w-[150px] mb-2" />
                    <Skeleton className="h-3 w-full" />
                </CardContent>
            </Card>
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
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                </div>
            </CardContent>
        </Card>
    );
}

export default function AdminDashboard() {
  const { loading } = useData();

  return (
    <div className="space-y-6 py-4">
      <Suspense fallback={null}>
        {!loading && <ExpiryAlertLoader />}
      </Suspense>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Suspense fallback={<StatCardsSkeleton />}>
          {!loading && <StatCards />}
          {loading && <StatCardsSkeleton />}
        </Suspense>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Suspense fallback={<TableSkeleton />}>
          {!loading && <PendingTransactionsTable />}
          {loading && <TableSkeleton />}
        </Suspense>
        <Suspense fallback={<TableSkeleton />}>
          {!loading && <SlowMovingProducts />}
          {loading && <TableSkeleton />}
        </Suspense>
      </div>
    </div>
  );
}
