'use client';
import { DashboardCard } from "@/components/dashboard-card";
import { getProducts, getTransactions } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Wallet, QrCode, TrendingUp } from "lucide-react";
import React from "react";
import type { Product, Transaction } from "@/lib/data";

export default function AdminDashboard() {
  const [products, setProducts] = React.useState<Product[]>([]);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const [productsData, transactionsData] = await Promise.all([
          getProducts(),
          getTransactions()
        ]);
        setProducts(productsData);
        setTransactions(transactionsData);
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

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
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
          description={topSellingProduct ? `Sold ${productSales[topSellingProductId] || 0} units` : 'No sales yet'} 
          Icon={TrendingUp} 
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
          <CardDescription>An overview of the latest sales across all groups.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.slice(0, 5).map(t => (
                <TableRow key={t.id}>
                  <TableCell>{new Date(t.date).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{t.group}</Badge>
                  </TableCell>
                  <TableCell>{t.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}</TableCell>
                  <TableCell>{t.paymentMethod}</TableCell>
                  <TableCell className="text-right">₹{t.total.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
