"use client";
import * as React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { getTransactions } from '@/lib/db';
import type { Transaction } from '@/lib/data';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Download } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';

export default function TransactionsPage() {
    const { user } = useAuth();
    const [transactions, setTransactions] = React.useState<Transaction[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [filterPayment, setFilterPayment] = React.useState('all');
    const [filterDate, setFilterDate] = React.useState('');
    const { toast } = useToast();
    
    React.useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const data = await getTransactions();
                setTransactions(data);
            } catch (error) {
                console.error("Failed to fetch transactions:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const repTransactions = user ? transactions.filter(t => t.group === user.group) : [];

    const filteredTransactions = repTransactions.filter(t => {
        const paymentMatch = filterPayment === 'all' || t.paymentMethod === filterPayment;
        const dateMatch = !filterDate || new Date(t.date).toISOString().startsWith(filterDate);
        return paymentMatch && dateMatch;
    });

    const handleExport = () => {
        if (filteredTransactions.length === 0) {
            toast({
                variant: 'destructive',
                title: 'No Data to Export',
                description: 'There are no transactions matching the current filters.',
            });
            return;
        }

        const escapeCsvField = (field: any): string => {
            if (field === null || field === undefined) {
                return '';
            }
            const stringField = String(field);
            if (stringField.search(/("|,|\n)/g) >= 0) {
                return `"${stringField.replace(/"/g, '""')}"`;
            }
            return stringField;
        };

        const headers = ['ID', 'Date', 'Group', 'Rep', 'Buyer Name', 'Items', 'Payment Method', 'Total'];
        const csvRows = [
            headers.join(','),
            ...filteredTransactions.map(t => {
                const itemsString = t.items.map(i => `${i.name} (x${i.quantity})`).join('; ');
                const dateString = new Date(t.date).toLocaleString();
                
                return [
                    escapeCsvField(t.id),
                    escapeCsvField(dateString),
                    escapeCsvField(t.group),
                    escapeCsvField(t.rep),
                    escapeCsvField(t.buyerName || 'N/A'),
                    escapeCsvField(itemsString),
                    escapeCsvField(t.paymentMethod),
                    escapeCsvField(t.total.toFixed(2))
                ].join(',');
            })
        ];

        const csvContent = csvRows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `sanjeevika-transactions-${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        toast({
            title: 'Export Successful',
            description: `${filteredTransactions.length} transactions have been exported to CSV.`,
        });
    };

    if (loading) {
       return (
        <div className="flex h-screen w-full items-center justify-center bg-background">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
        </div>
      );
    }

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                    <div>
                        <CardTitle>Transaction History</CardTitle>
                        <CardDescription>View all your past sales and filter them as needed.</CardDescription>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleExport}>
                        <Download className="mr-2 h-4 w-4" />
                        Export
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <div className="flex gap-4 mb-4">
                    <Input 
                        type="date"
                        className="w-auto"
                        value={filterDate}
                        onChange={e => setFilterDate(e.target.value)}
                    />
                    <Select value={filterPayment} onValueChange={setFilterPayment}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Filter by payment..." />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Payment Types</SelectItem>
                            <SelectItem value="Cash">Cash</SelectItem>
                            <SelectItem value="Online">Online</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <ScrollArea className="h-[calc(100vh-22rem)] rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow className="sticky top-0 bg-card">
                                <TableHead>Date</TableHead>
                                <TableHead>Items</TableHead>
                                <TableHead>Buyer</TableHead>
                                <TableHead>Payment</TableHead>
                                <TableHead className="text-right">Total</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredTransactions.map(t => (
                                <TableRow key={t.id}>
                                    <TableCell>{new Date(t.date).toLocaleDateString()}</TableCell>
                                    <TableCell className="max-w-xs truncate">
                                        {t.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}
                                    </TableCell>
                                    <TableCell>{t.buyerName || 'N/A'}</TableCell>
                                    <TableCell>
                                        <Badge variant={t.paymentMethod === 'Online' ? 'default' : 'secondary'}>{t.paymentMethod}</Badge>
                                    </TableCell>
                                    <TableCell className="text-right font-medium">₹{t.total.toFixed(2)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </ScrollArea>
            </CardContent>
        </Card>
    );
}
