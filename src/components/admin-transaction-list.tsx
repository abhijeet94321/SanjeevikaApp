
"use client";
import * as React from 'react';
import type { Transaction } from '@/lib/data';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button, buttonVariants } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Trash2, Calendar as CalendarIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Checkbox } from './ui/checkbox';
import { deleteMultipleTransactions, updateTransaction } from '@/lib/db';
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
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover';
import { Calendar } from './ui/calendar';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Label } from './ui/label';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';


export function AdminTransactionList({ initialTransactions, onDataChange }: { initialTransactions: Transaction[], onDataChange: () => Promise<void> }) {
    const [transactions, setTransactions] = React.useState<Transaction[]>(initialTransactions);
    const [loading, setLoading] = React.useState(false);
    const [filterGroup, setFilterGroup] = React.useState('all');
    const [filterPayment, setFilterPayment] = React.useState('all');
    const [filterDate, setFilterDate] = React.useState<Date | undefined>(undefined);
    const [selectedRows, setSelectedRows] = React.useState<string[]>([]);
    const [isDeleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);
    const { toast } = useToast();

    React.useEffect(() => {
        setTransactions(initialTransactions);
        setSelectedRows([]);
    }, [initialTransactions]);

    const uniqueGroups = [...new Set(transactions.map(t => t.group))].sort();

    const filteredTransactions = transactions.filter(t => {
        const groupMatch = filterGroup === 'all' || t.group === filterGroup;
        const paymentMatch = filterPayment === 'all' || t.paymentMethod === filterPayment;
        const dateMatch = !filterDate || new Date(t.date).toISOString().startsWith(format(filterDate, 'yyyy-MM-dd'));
        return groupMatch && dateMatch && paymentMatch;
    });

    const handleSelectAll = (checked: boolean) => {
        setSelectedRows(checked ? filteredTransactions.map(t => t.id) : []);
    };
    
    const handleSelectRow = (id: string, checked: boolean) => {
        setSelectedRows(prev => checked ? [...prev, id] : prev.filter(rowId => rowId !== id));
    };

    const handleDeleteSelected = async () => {
        setLoading(true);
        try {
            await deleteMultipleTransactions(selectedRows);
            toast({ title: "Transactions Deleted", description: `${selectedRows.length} transactions have been removed and stock restored.`, variant: 'destructive' });
            setSelectedRows([]);
            await onDataChange();
        } catch (error) {
            console.error(error);
            toast({ title: "Error", description: "Could not delete transactions.", variant: 'destructive' });
        } finally {
            setLoading(false);
            setDeleteConfirmOpen(false);
        }
    };

    const handleUpdatePaymentStatus = async (transactionId: string, newStatus: 'Cash' | 'Online') => {
        setLoading(true);
        try {
            await updateTransaction(transactionId, { paymentMethod: newStatus });
            toast({ title: "Payment Status Updated", description: `Transaction has been updated to ${newStatus}.` });
            await onDataChange();
        } catch (error) {
            console.error("Failed to update status:", error);
            toast({ title: "Error", description: "Could not update the payment status.", variant: "destructive" });
        } finally {
            setLoading(false);
        }
    }
  
    const isAllSelected = selectedRows.length > 0 && selectedRows.length === filteredTransactions.length;

    const getPaymentBadge = (paymentMethod: 'Cash' | 'Online' | 'Pending') => {
        switch (paymentMethod) {
            case 'Online': return <Badge variant="default">Online</Badge>;
            case 'Cash': return <Badge variant="secondary">Cash</Badge>;
            case 'Pending': return <Badge variant="destructive">Pending</Badge>;
            default: return <Badge variant="outline">{paymentMethod}</Badge>;
        }
    }

    return (
        <div className="h-full flex flex-col">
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
                    <Select value={filterGroup} onValueChange={setFilterGroup}>
                        <SelectTrigger className="w-full sm:w-[180px]">
                            <SelectValue placeholder="Filter by group..." />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Groups</SelectItem>
                            {uniqueGroups.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                        </SelectContent>
                    </Select>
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
                {selectedRows.length > 0 && (
                    <Button size="sm" variant="destructive" onClick={() => setDeleteConfirmOpen(true)} disabled={loading}>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete ({selectedRows.length})
                    </Button>
                )}
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-2">
                {filteredTransactions.length > 0 && (
                    <div className="flex items-center space-x-3 p-3 border rounded-lg bg-card text-card-foreground">
                        <Checkbox
                            id="select-all-mobile"
                            checked={isAllSelected}
                            onCheckedChange={(checked) => handleSelectAll(!!checked)}
                            aria-label="Select all transactions on page"
                            className="h-5 w-5"
                        />
                        <Label
                            htmlFor="select-all-mobile"
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                        >
                            Select All
                        </Label>
                    </div>
                )}
                {filteredTransactions.map((t) => (
                    <div key={t.id} className="rounded-lg border bg-card text-card-foreground p-3 space-y-2 relative" data-state={selectedRows.includes(t.id) ? "selected" : ""}>
                        <div className="absolute top-3 right-3">
                           <Checkbox
                                checked={selectedRows.includes(t.id)}
                                onCheckedChange={(checked) => handleSelectRow(t.id, !!checked)}
                                aria-label="Select transaction"
                                className="h-5 w-5"
                            />
                        </div>
                        <div className="flex justify-between items-start pr-8">
                            <div className='space-y-1'>
                                <p className="font-semibold">{new Date(t.date).toLocaleDateString()}</p>
                                <Badge variant="outline">{t.group}</Badge>
                            </div>
                            <p className="font-bold text-lg">₹{t.total.toFixed(2)}</p>
                        </div>
                        <p className="text-sm text-muted-foreground break-words">
                            {t.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}
                        </p>
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground truncate">{t.rep} / {t.buyerName}</span>
                            {getPaymentBadge(t.paymentMethod)}
                        </div>
                        {t.paymentMethod === 'Pending' && (
                             <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="sm" className="mt-2 w-full">Update Status</Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                    <DropdownMenuItem onClick={() => handleUpdatePaymentStatus(t.id, 'Cash')}>Paid with Cash</DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleUpdatePaymentStatus(t.id, 'Online')}>Paid Online</DropdownMenuItem>
                                </DropdownMenuContent>
                             </DropdownMenu>
                        )}
                    </div>
                ))}
                {filteredTransactions.length === 0 && (
                    <div className="text-center text-muted-foreground py-8">
                        No transactions found.
                    </div>
                )}
            </div>
            
            {/* Desktop Table */}
            <div className="relative hidden md:flex flex-1 flex-col overflow-auto rounded-md border">
                <Table>
                    <TableHeader className="sticky top-0 z-10 bg-card">
                        <TableRow>
                            <TableHead className="w-[50px]">
                               <Checkbox
                                    checked={isAllSelected}
                                    onCheckedChange={handleSelectAll}
                                    aria-label="Select all rows"
                                />
                            </TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Group</TableHead>
                            <TableHead>Rep</TableHead>
                            <TableHead>Items</TableHead>
                            <TableHead>Buyer</TableHead>
                            <TableHead>Payment</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredTransactions.map(t => (
                            <TableRow key={t.id} data-state={selectedRows.includes(t.id) ? "selected" : ""}>
                                <TableCell>
                                    <Checkbox
                                        checked={selectedRows.includes(t.id)}
                                        onCheckedChange={(checked) => handleSelectRow(t.id, !!checked)}
                                        aria-label="Select row"
                                    />
                                </TableCell>
                                <TableCell className="whitespace-nowrap">{new Date(t.date).toLocaleDateString()}</TableCell>
                                <TableCell><Badge variant="outline">{t.group}</Badge></TableCell>
                                <TableCell className="whitespace-nowrap">{t.rep}</TableCell>
                                <TableCell className="max-w-md whitespace-normal">
                                    {t.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}
                                </TableCell>
                                <TableCell className="whitespace-nowrap">{t.buyerName}</TableCell>
                                <TableCell>
                                    {getPaymentBadge(t.paymentMethod)}
                                </TableCell>
                                <TableCell className="text-right font-medium whitespace-nowrap">₹{t.total.toFixed(2)}</TableCell>
                                <TableCell className="text-center">
                                     {t.paymentMethod === 'Pending' ? (
                                         <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="sm">Update</Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent>
                                                <DropdownMenuItem onClick={() => handleUpdatePaymentStatus(t.id, 'Cash')}>Paid with Cash</DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleUpdatePaymentStatus(t.id, 'Online')}>Paid Online</DropdownMenuItem>
                                            </DropdownMenuContent>
                                         </DropdownMenu>
                                     ) : '-'}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
             <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete {selectedRows.length} transaction(s) and restore the stock for all items involved.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={handleDeleteSelected} 
                            disabled={loading} 
                            className={buttonVariants({ variant: "destructive" })}
                        >
                            {loading ? (
                                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div>
                            ) : `Delete`}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
