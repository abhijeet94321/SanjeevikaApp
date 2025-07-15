
"use client";
import * as React from 'react';
import { deleteTransaction } from '@/lib/db';
import type { Transaction, User } from '@/lib/data';
import { Button, buttonVariants } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Download, Calendar as CalendarIcon, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';

export function RepTransactionList({ 
    initialTransactions, 
    user,
    onDataChange 
}: { 
    initialTransactions: Transaction[], 
    user: User,
    onDataChange: () => Promise<void> 
}) {
    const [transactions, setTransactions] = React.useState<Transaction[]>(initialTransactions);
    const [filterPayment, setFilterPayment] = React.useState('all');
    const [filterDate, setFilterDate] = React.useState<Date | undefined>(undefined);
    const [transactionToDelete, setTransactionToDelete] = React.useState<Transaction | null>(null);
    const [isDeleting, setIsDeleting] = React.useState(false);
    const { toast } = useToast();
    
    React.useEffect(() => {
        setTransactions(initialTransactions);
    }, [initialTransactions]);


    const filteredTransactions = transactions.filter(t => {
        const paymentMatch = filterPayment === 'all' || t.paymentMethod === filterPayment;
        const dateMatch = !filterDate || new Date(t.date).toISOString().startsWith(format(filterDate, 'yyyy-MM-dd'));
        return paymentMatch && dateMatch;
    });

    const handleDeleteTransaction = async () => {
        if (!transactionToDelete) return;
        setIsDeleting(true);
        try {
            await deleteTransaction(transactionToDelete.id);
            toast({
                title: "Transaction Deleted",
                description: "The transaction has been removed and stock has been restored.",
            });
            await onDataChange();
            setTransactionToDelete(null);
        } catch (error) {
            console.error("Failed to delete transaction:", error);
            toast({
                variant: 'destructive',
                title: 'Deletion Failed',
                description: 'Could not delete the transaction. Please try again.',
            });
        } finally {
            setIsDeleting(false);
        }
    };

    const handleExport = () => {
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
        
        let csvRows = [headers.join(',')];

        if (filteredTransactions.length > 0) {
            const dataRows = filteredTransactions.map(t => {
                const itemsString = t.items.map(i => `${i.name} (x${i.quantity})`).join('; ');
                const dateString = new Date(t.date).toLocaleString();
                
                return [
                    escapeCsvField(t.id),
                    escapeCsvField(dateString),
                    escapeCsvField(t.group),
                    escapeCsvField(t.rep),
                    escapeCsvField(t.buyerName),
                    escapeCsvField(itemsString),
                    escapeCsvField(t.paymentMethod),
                    escapeCsvField(t.total.toFixed(2))
                ].join(',');
            });
            csvRows = [...csvRows, ...dataRows];
        }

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
            description: `${filteredTransactions.length} transactions have been exported.`,
        });
    };
    
    const getPaymentBadge = (paymentMethod: 'Cash' | 'Online' | 'Pending') => {
        switch (paymentMethod) {
            case 'Online': return <Badge variant="default">Online</Badge>;
            case 'Cash': return <Badge variant="secondary">Cash</Badge>;
            case 'Pending': return <Badge variant="destructive">Pending</Badge>;
            default: return <Badge variant="outline">{paymentMethod}</Badge>;
        }
    }

    return (
        <>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-4">
                <div className="flex flex-col sm:flex-row gap-4">
                        <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn(
                                    "w-full sm:w-auto justify-start text-left font-normal",
                                    !filterDate && "text-muted-foreground"
                                )}
                            >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {filterDate ? format(filterDate, "PPP") : <span>Select date</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                            <Calendar
                                mode="single"
                                selected={filterDate}
                                onSelect={setFilterDate}
                                initialFocus
                            />
                        </PopoverContent>
                    </Popover>
                    <Select value={filterPayment} onValueChange={setFilterPayment}>
                        <SelectTrigger className="w-full sm:w-[180px]">
                            <SelectValue placeholder="Filter by payment..." />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Payment Types</SelectItem>
                            <SelectItem value="Cash">Cash</SelectItem>
                            <SelectItem value="Online">Online</SelectItem>
                            <SelectItem value="Pending">Pending</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <Button variant="outline" size="sm" onClick={handleExport}>
                    <Download className="mr-2 h-4 w-4" />
                    Export
                </Button>
            </div>

            <div className="overflow-x-auto">
                {/* Mobile Card List */}
                <div className="space-y-2 md:hidden">
                    {filteredTransactions.map((t) => (
                        <div key={t.id} className="rounded-lg border bg-card text-card-foreground p-3">
                            <div className="flex justify-between items-center font-semibold">
                                <span>{new Date(t.date).toLocaleDateString()}</span>
                                <span className="text-base">₹{t.total.toFixed(2)}</span>
                            </div>
                            <div className="text-sm text-muted-foreground mt-1">
                                <p>{t.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}</p>
                            </div>
                            <div className="flex justify-between items-center text-sm mt-2">
                                <span className="text-muted-foreground truncate">{t.buyerName}</span>
                                <div className="flex items-center gap-2">
                                    {getPaymentBadge(t.paymentMethod)}
                                    {user && t.rep === user.name && (
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setTransactionToDelete(t)}>
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                    {filteredTransactions.length === 0 && (
                        <div className="text-center text-muted-foreground py-8">
                            No transactions found.
                        </div>
                    )}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Items</TableHead>
                                <TableHead>Buyer</TableHead>
                                <TableHead>Payment</TableHead>
                                <TableHead className="text-right">Total</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredTransactions.length > 0 ? (
                                filteredTransactions.map(t => (
                                    <TableRow key={t.id}>
                                        <TableCell className="whitespace-nowrap">{new Date(t.date).toLocaleDateString()}</TableCell>
                                        <TableCell className="max-w-xs whitespace-normal">
                                            {t.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">{t.buyerName}</TableCell>
                                        <TableCell>
                                            {getPaymentBadge(t.paymentMethod)}
                                        </TableCell>
                                        <TableCell className="text-right font-medium whitespace-nowrap">₹{t.total.toFixed(2)}</TableCell>
                                        <TableCell>
                                            {user && t.rep === user.name ? (
                                                <Button variant="ghost" size="icon" onClick={() => setTransactionToDelete(t)}>
                                                    <Trash2 className="h-4 w-4 text-destructive" />
                                                </Button>
                                            ) : null}
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-24 text-center">
                                        No transactions found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
            <AlertDialog open={!!transactionToDelete} onOpenChange={(open) => !open && setTransactionToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will permanently delete this transaction and restore the item stock. This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDeleteTransaction}
                            disabled={isDeleting}
                            className={buttonVariants({ variant: "destructive" })}
                        >
                            {isDeleting ? (
                                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div>
                            ) : `Delete`}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
