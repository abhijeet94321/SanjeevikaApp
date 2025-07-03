import { DashboardCard } from "@/components/dashboard-card";
import { products, transactions } from "@/lib/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Package, Users, Activity } from "lucide-react";

export default function AdminDashboard() {
  const totalSales = transactions.reduce((sum, t) => sum + t.total, 0);
  const totalProducts = products.length;
  const groups = new Set(products.map(p => p.group));
  const lowStockItems = products.filter(p => p.stock < 10).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DashboardCard 
          title="Total Revenue" 
          value={`$${totalSales.toFixed(2)}`} 
          description="Lifetime sales across all groups"
          Icon={DollarSign} 
        />
        <DashboardCard 
          title="Total Products" 
          value={totalProducts} 
          description="Unique products in inventory"
          Icon={Package} 
        />
        <DashboardCard 
          title="Active Groups" 
          value={groups.size}
          description="Number of sales zones" 
          Icon={Users} 
        />
        <DashboardCard 
          title="Low Stock Alerts" 
          value={lowStockItems}
          description="Products with less than 10 units" 
          Icon={Activity} 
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
