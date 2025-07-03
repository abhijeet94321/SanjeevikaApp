"use client"
import React from "react";
import { useAuth } from "@/hooks/use-auth";
import { DashboardCard } from "@/components/dashboard-card";
import { listenToProducts, listenToTransactions } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DollarSign, Wallet, QrCode, TrendingUp } from "lucide-react";
import type { Product, Transaction } from "@/lib/data";

export default function RepDashboard() {
  const { user } = useAuth();
  const [products, setProducts] = React.useState<Product[]>([]);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (user) {
      setLoading(true);
      let productsLoaded = false;
      let transactionsLoaded = false;
      
      const unsubProducts = listenToProducts((data) => {
        setProducts(data);
        productsLoaded = true;
        if (transactionsLoaded) setLoading(false);
      });

      const unsubTransactions = listenToTransactions((data) => {
        setTransactions(data);
        transactionsLoaded = true;
        if (productsLoaded) setLoading(false);
      });
      
      return () => {
        unsubProducts();
        unsubTransactions();
      };
    }
  }, [user]);

  if (loading || !user) return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
    </div>
  );

  const repGroup = user.group;
  const repTransactions = transactions.filter(t => t.group === repGroup);
  const repProducts = products.filter(p => p.group === repGroup);

  const totalSales = repTransactions.reduce((sum, t) => sum + t.total, 0);
  const cashSales = repTransactions.filter(t => t.paymentMethod === 'Cash').reduce((sum, t) => sum + t.total, 0);
  const onlineSales = repTransactions.filter(t => t.paymentMethod === 'Online').reduce((sum, t) => sum + t.total, 0);
  
  const productSales = repTransactions.flatMap(t => t.items).reduce((acc, item) => {
    acc[item.productId] = (acc[item.productId] || 0) + item.quantity;
    return acc;
  }, {} as Record<string, number>);

  const topSellingProductId = Object.keys(productSales).length > 0 
    ? Object.keys(productSales).reduce((a, b) => productSales[a] > productSales[b] ? a : b)
    : '';
  const topSellingProduct = repProducts.find(p => p.id === topSellingProductId);

  return (
    <div className="space-y-6 py-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
      </div>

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
              {repTransactions.slice(0, 10).map(t => (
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
    </div>
  );
}
