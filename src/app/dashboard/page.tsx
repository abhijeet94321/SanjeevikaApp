"use client"
import { useAuth } from "@/hooks/use-auth";
import { DashboardCard } from "@/components/dashboard-card";
import { products, transactions } from "@/lib/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DollarSign, Package, Activity, ShoppingCart } from "lucide-react";

export default function RepDashboard() {
  const { user } = useAuth();
  
  if (!user) return null;

  const repGroup = user.group;
  const repTransactions = transactions.filter(t => t.group === repGroup);
  const repProducts = products.filter(p => p.group === repGroup);

  const totalSales = repTransactions.reduce((sum, t) => sum + t.total, 0);
  const totalProductsInGroup = repProducts.length;
  const lowStockItems = repProducts.filter(p => p.stock < 10).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DashboardCard 
          title="Your Sales" 
          value={`$${totalSales.toFixed(2)}`} 
          description="Total sales you've made"
          Icon={DollarSign} 
        />
        <DashboardCard 
          title="Your Products" 
          value={totalProductsInGroup} 
          description="Products available in your group"
          Icon={Package} 
        />
        <DashboardCard 
          title="Total Transactions" 
          value={repTransactions.length}
          description="Number of sales logged" 
          Icon={ShoppingCart} 
        />
        <DashboardCard 
          title="Low Stock Alerts" 
          value={lowStockItems}
          description="Products in your group with <10 units" 
          Icon={Activity} 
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
              {repTransactions.slice(0, 5).map(t => (
                <TableRow key={t.id}>
                  <TableCell>{new Date(t.date).toLocaleDateString()}</TableCell>
                  <TableCell>{t.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}</TableCell>
                  <TableCell>{t.paymentMethod}</TableCell>
                  <TableCell className="text-right">${t.total.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
