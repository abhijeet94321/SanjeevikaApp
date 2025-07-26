
"use client";

import * as React from "react";
import type { Product, Batch } from "@/lib/data";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, PlusCircle, ArrowUpDown, Download, Upload, Trash2, Search, Calendar as CalendarIcon, PackagePlus, Pencil } from "lucide-react";
import { StockIndicator } from "./stock-indicator";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addProduct, deleteProduct, updateProduct, deleteMultipleProducts, bulkUpdateInventory } from "@/lib/db";
import { ScrollArea } from "./ui/scroll-area";
import { Checkbox } from "./ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";
import { Calendar } from "./ui/calendar";
import { format, addDays, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

type ProductWithSales = Product & { stockSold?: number };
type SortKey = keyof ProductWithSales | '';

function getPriceRange(batches: Batch[]): string {
    if (!batches || batches.length === 0) {
      return "N/A";
    }
  
    const prices = batches.map(b => b.price);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
  
    if (minPrice === maxPrice) {
      return `₹${minPrice.toFixed(2)}`;
    }
  
    return `₹${minPrice.toFixed(2)} - ₹${maxPrice.toFixed(2)}`;
}

export function InventoryTable({ initialProducts, groups }: { initialProducts: ProductWithSales[], groups: string[] }) {
  const [products, setProducts] = React.useState<ProductWithSales[]>(initialProducts);
  const [isFormOpen, setFormOpen] = React.useState(false);
  const [isBatchFormOpen, setBatchFormOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ProductWithSales | null>(null);
  const [editingBatch, setEditingBatch] = React.useState<Batch | null>(null);
  const [sortKey, setSortKey] = React.useState<SortKey>('name');
  const [sortDirection, setSortDirection] = React.useState<'asc' | 'desc'>('asc');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [selectedRows, setSelectedRows] = React.useState<string[]>([]);
  const [isDeleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);
  const [deletingBatchInfo, setDeletingBatchInfo] = React.useState<{product: Product, batch: Batch} | null>(null);
  const [filterGroup, setFilterGroup] = React.useState('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  React.useEffect(() => {
    setProducts(initialProducts);
    setSelectedRows([]);
  }, [initialProducts]);

  const handleSort = (key: keyof ProductWithSales) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const sortedAndFilteredProducts = React.useMemo(() => {
    const filtered = products.filter(p => {
        const groupMatch = filterGroup === 'all' || p.group === filterGroup;
        const searchMatch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
        return groupMatch && searchMatch;
    });

    if (!sortKey) return filtered;

    return [...filtered].sort((a, b) => {
      const aValue = a[sortKey];
      const bValue = b[sortKey];
      if (aValue === undefined || aValue === null) return 1;
      if (bValue === undefined || bValue === null) return -1;
      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [products, sortKey, sortDirection, filterGroup, searchQuery]);

  const handleAddOrEditProduct = async (productFormData: { id?: string, name: string, group: string }) => {
    setIsSubmitting(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, {
            name: productFormData.name,
            group: productFormData.group,
        });
        toast({ title: "Product Updated", description: `${productFormData.name} has been successfully updated.` });
      } else {
        const newProductData: Omit<Product, 'stock'> = {
          id: productFormData.id!,
          name: productFormData.name,
          group: productFormData.group,
          batches: [],
        };
        await addProduct(newProductData);
        toast({ title: "Product Added", description: `Product has been successfully added.` });
      }
      setFormOpen(false);
      setEditingProduct(null);
    } catch (error: any) {
       toast({ title: "Error", description: error.message || "Could not save the product.", variant: 'destructive' });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const handleAddOrEditBatch = async (batchData: Batch) => {
    if (!editingProduct) return;
    setIsSubmitting(true);
    try {
        let updatedBatches: Batch[];
        if (editingBatch) { // Editing existing batch
            updatedBatches = editingProduct.batches.map(b => b.id === editingBatch.id ? batchData : b);
            toast({ title: "Batch Updated", description: `Batch ${batchData.id} has been updated.`});
        } else { // Adding new batch
            if (editingProduct.batches.some(b => b.id === batchData.id)) {
                throw new Error(`Batch with ID ${batchData.id} already exists for this product.`);
            }
            updatedBatches = [...(editingProduct.batches || []), batchData];
            toast({ title: "Batch Added", description: `New batch for ${editingProduct.name} has been added.`});
        }
        
        await updateProduct(editingProduct.id, { batches: updatedBatches });
        
        setBatchFormOpen(false);
        setEditingProduct(null);
        setEditingBatch(null);
    } catch(error: any) {
        toast({ title: "Error", description: error.message || "Could not save batch.", variant: 'destructive' });
    } finally {
        setIsSubmitting(false);
    }
  }

  const handleDeleteProduct = async (productId: string) => {
    try {
        await deleteProduct(productId);
        toast({ title: "Product Deleted", description: "The product has been removed.", variant: 'destructive' });
    } catch (error) {
        toast({ title: "Error", description: "Could not delete the product.", variant: 'destructive' });
    }
  };

  const handleDeleteBatch = async () => {
    if (!deletingBatchInfo) return;
    const { product, batch } = deletingBatchInfo;
    setIsSubmitting(true);
    try {
        const updatedBatches = product.batches.filter(b => b.id !== batch.id);
        await updateProduct(product.id, { batches: updatedBatches });
        toast({ title: "Batch Deleted", description: `Batch ${batch.id} has been removed.`, variant: 'destructive' });
        setDeletingBatchInfo(null);
    } catch (error) {
        toast({ title: "Error", description: "Could not delete the batch.", variant: 'destructive' });
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleDeleteSelectedProducts = async () => {
    setIsSubmitting(true);
    try {
        await deleteMultipleProducts(selectedRows);
        toast({ title: "Products Deleted", description: `${selectedRows.length} products have been removed.`, variant: 'destructive' });
        setSelectedRows([]);
    } catch (error) {
        toast({ title: "Error", description: "Could not delete the selected products.", variant: 'destructive' });
    } finally {
        setIsSubmitting(false);
        setDeleteConfirmOpen(false);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    setSelectedRows(checked ? sortedAndFilteredProducts.map(p => p.id) : []);
  };
  
  const handleSelectRow = (id: string, checked: boolean) => {
    setSelectedRows(prev => checked ? [...prev, id] : prev.filter(rowId => rowId !== id));
  };
  
  const isAllSelected = selectedRows.length > 0 && selectedRows.length === sortedAndFilteredProducts.length;

  const handleExport = () => {
    const allBatches = products.flatMap(p => p.batches.map(b => ({
      ...b,
      productId: p.id,
      productName: p.name,
      group: p.group,
    })));

    const headers = ['productId', 'productName', 'group', 'batchId', 'price', 'quantity', 'expiryDate', 'receivedDate'];
    
    let csvRows = [headers.join(',')];
    let toastDescription = "The inventory has been exported.";

    if (allBatches.length > 0) {
      const dataRows = allBatches.map(row => 
        [
            row.productId, 
            row.productName, 
            row.group, 
            row.id, 
            row.price, 
            row.quantity, 
            row.expiryDate ? format(parseISO(row.expiryDate), 'yyyy-MM-dd') : '',
            row.receivedDate ? format(parseISO(row.receivedDate), 'yyyy-MM-dd') : ''
        ].join(',')
      );
      csvRows = [...csvRows, ...dataRows];
    } else {
        toastDescription = "No inventory data to export, but an empty file with headers was downloaded.";
    }
    
    const csvContent = csvRows.join('\\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `sanjeevika-inventory-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Export Initiated", description: toastDescription });
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target?.result as string;
      setIsSubmitting(true);
      try {
        await bulkUpdateInventory(content);
        toast({ title: "Import Successful", description: `Inventory has been updated.` });
      } catch (error: any) {
        toast({ title: "Import Failed", description: error.message || "An error occurred during import.", variant: "destructive" });
      } finally {
        setIsSubmitting(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div>
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" style={{ display: 'none' }} />
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-4">
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                      placeholder="Search products..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full sm:w-[250px] pl-9"
                  />
                </div>
                <Select value={filterGroup} onValueChange={setFilterGroup}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                        <SelectValue placeholder="Filter by group..." />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Groups</SelectItem>
                        {groups.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
            <div className="flex justify-end gap-2">
                {selectedRows.length > 0 && (
                    <Button size="sm" variant="destructive" onClick={() => setDeleteConfirmOpen(true)} disabled={isSubmitting}>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete ({selectedRows.length})
                    </Button>
                )}
                 <Button size="sm" variant="outline" onClick={handleExport} disabled={isSubmitting}>
                    <Download className="h-4 w-4 mr-2" /> Export
                </Button>
                <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isSubmitting}>
                    <Upload className="h-4 w-4 mr-2" /> Import
                </Button>
                <Dialog open={isFormOpen} onOpenChange={(isOpen) => { if (!isOpen) setEditingProduct(null); setFormOpen(isOpen); }}>
                    <DialogTrigger asChild>
                        <Button size="sm" onClick={() => setEditingProduct(null)} disabled={isSubmitting}>
                            <PlusCircle className="h-4 w-4 mr-2" /> Add Product
                        </Button>
                    </DialogTrigger>
                    <ProductForm 
                        product={editingProduct}
                        onSubmit={handleAddOrEditProduct}
                        onClose={() => { setFormOpen(false); setEditingProduct(null); }}
                        isSubmitting={isSubmitting}
                    />
                </Dialog>
            </div>
        </div>
      <ScrollArea className="h-[calc(100vh-20rem)] rounded-md border">
        <Table>
          <TableHeader>
            <TableRow className="sticky top-0 bg-card z-10">
              <TableHead className="w-[50px]">
                <Checkbox
                  checked={isAllSelected}
                  onCheckedChange={handleSelectAll}
                  aria-label="Select all rows"
                />
              </TableHead>
              <TableHead>
                <Button variant="ghost" onClick={() => handleSort('name')}>
                  Product Name <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead>
                <Button variant="ghost" onClick={() => handleSort('group')}>
                    Group <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead>
                <Button variant="ghost" onClick={() => handleSort('stock')}>
                    Stock Available <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead>Batches</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedAndFilteredProducts.map((product) => (
              <TableRow key={product.id} data-state={selectedRows.includes(product.id) ? "selected" : ""}>
                 <TableCell>
                    <Checkbox
                        checked={selectedRows.includes(product.id)}
                        onCheckedChange={(checked) => handleSelectRow(product.id, !!checked)}
                        aria-label="Select row"
                    />
                </TableCell>
                <TableCell className="font-medium">{product.name}</TableCell>
                <TableCell>{product.group}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <StockIndicator stock={product.stock} /> {product.stock}
                  </div>
                </TableCell>
                <TableCell>
                    <div className="flex flex-col gap-2">
                        {product.batches?.sort((a,b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()).map(batch => (
                           <div key={batch.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-xs p-2 rounded-md border bg-muted/50 relative group/batch">
                                <div className="font-semibold col-span-2">Batch: {batch.id}</div>
                                <div>Price: <span className="font-medium">₹{batch.price.toFixed(2)}</span></div>
                                <div className="text-right">Stock: <span className="font-medium">{batch.quantity} units</span></div>
                                <div className="col-span-2 text-muted-foreground flex justify-between">
                                    <span>Rec: {batch.receivedDate ? format(parseISO(batch.receivedDate), "dd/MM/yy") : 'N/A'}</span>
                                    <span>Exp: {batch.expiryDate ? format(parseISO(batch.expiryDate), "dd/MM/yy") : 'N/A'}</span>
                                </div>
                                <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover/batch:opacity-100 transition-opacity">
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setEditingProduct(product); setEditingBatch(batch); setBatchFormOpen(true); }}>
                                        <Pencil className="h-3 w-3" />
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setDeletingBatchInfo({product, batch})}>
                                        <Trash2 className="h-3 w-3 text-destructive" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </TableCell>
                <TableCell className="text-right font-medium">{getPriceRange(product.batches)}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Open menu</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuItem onClick={() => { setEditingProduct(product); setFormOpen(true); }}>
                        Edit Product Details
                      </DropdownMenuItem>
                       <DropdownMenuItem onClick={() => { setEditingProduct(product); setEditingBatch(null); setBatchFormOpen(true); }}>
                        <PackagePlus className="mr-2 h-4 w-4" />
                        Add New Batch
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteProduct(product.id)}>
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
      <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete {selectedRows.length} product(s) and all their batches.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
                <AlertDialogAction 
                    onClick={handleDeleteSelectedProducts} 
                    disabled={isSubmitting} 
                    className={buttonVariants({ variant: "destructive" })}
                >
                    {isSubmitting ? (
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div>
                    ) : `Delete`}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!deletingBatchInfo} onOpenChange={(isOpen) => { if (!isOpen) setDeletingBatchInfo(null)}}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Delete Batch?</AlertDialogTitle>
                <AlertDialogDescription>
                    Are you sure you want to delete batch "{deletingBatchInfo?.batch.id}" from product "{deletingBatchInfo?.product.name}"? This action cannot be undone.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isSubmitting} onClick={() => setDeletingBatchInfo(null)}>Cancel</AlertDialogCancel>
                <AlertDialogAction 
                    onClick={handleDeleteBatch} 
                    disabled={isSubmitting} 
                    className={buttonVariants({ variant: "destructive" })}
                >
                    {isSubmitting ? (
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div>
                    ) : `Delete Batch`}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
     <Dialog open={isBatchFormOpen} onOpenChange={(isOpen) => { if (!isOpen) { setEditingProduct(null); setEditingBatch(null); } setBatchFormOpen(isOpen); }}>
        <BatchForm
            product={editingProduct}
            batch={editingBatch}
            onSubmit={handleAddOrEditBatch}
            onClose={() => { setBatchFormOpen(false); setEditingProduct(null); setEditingBatch(null); }}
            isSubmitting={isSubmitting}
        />
     </Dialog>
    </div>
  );
}

function ProductForm({ product, onSubmit, onClose, isSubmitting }: { product: ProductWithSales | null, onSubmit: (data: any) => void, onClose: () => void, isSubmitting: boolean }) {
    const [id, setId] = React.useState('');
    const [name, setName] = React.useState('');
    const [group, setGroup] = React.useState('');
    
    const isEditing = !!product;

    React.useEffect(() => {
        if (product) {
            setId(product.id)
            setName(product.name);
            setGroup(product.group);
        } else {
            setId('');
            setName('');
            setGroup('');
        }
    }, [product]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSubmit({ id, name, group });
    };

    return (
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{product ? "Edit Product" : "Add New Product"}</DialogTitle>
                <DialogDescription>
                    {product ? "Update the details of the existing product." : "Fill in the details for the new product. You can add stock batches after creating the product."}
                </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 py-4">
                {!isEditing && (
                    <div className="space-y-2">
                        <Label htmlFor="id">Product ID</Label>
                        <Input id="id" value={id} onChange={e => setId(e.target.value)} required disabled={isSubmitting} />
                    </div>
                )}
                <div className="space-y-2">
                    <Label htmlFor="name">Product Name</Label>
                    <Input id="name" value={name} onChange={e => setName(e.target.value)} required disabled={isSubmitting} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="group">Group</Label>
                    <Input id="group" value={group} onChange={e => setGroup(e.target.value)} required disabled={isSubmitting} placeholder="e.g. Group 1" />
                </div>
                <DialogFooter>
                    <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div> : (product ? 'Save Changes' : 'Add Product')}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    );
}

function BatchForm({ product, batch, onSubmit, onClose, isSubmitting }: { product: ProductWithSales | null, batch: Batch | null, onSubmit: (data: any) => void, onClose: () => void, isSubmitting: boolean }) {
    const { toast } = useToast();
    const isEditing = !!batch;

    const [id, setId] = React.useState('');
    const [quantity, setQuantity] = React.useState(1);
    const [price, setPrice] = React.useState(0);
    const [receivedDate, setReceivedDate] = React.useState<Date | undefined>(new Date());
    const [expiryDate, setExpiryDate] = React.useState<Date | undefined>(addDays(new Date(), 365));

    React.useEffect(() => {
        if(batch) {
            setId(batch.id);
            setQuantity(batch.quantity);
            setPrice(batch.price);
            setReceivedDate(batch.receivedDate ? parseISO(batch.receivedDate) : undefined);
            setExpiryDate(batch.expiryDate ? parseISO(batch.expiryDate) : undefined);
        } else {
            // Reset for new batch
            setId('');
            setQuantity(1);
            setPrice(0);
            setReceivedDate(new Date());
            setExpiryDate(addDays(new Date(), 365));
        }
    }, [batch]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!id) {
            toast({ title: "ID Required", description: "Please enter a unique Batch ID.", variant: "destructive"});
            return;
        }
        if (price <= 0) {
            toast({ title: "Price Required", description: "Please enter a price greater than zero.", variant: "destructive"});
            return;
        }
        if (!expiryDate || !receivedDate) {
            toast({ title: "Date Required", description: "Please select both a received and expiry date.", variant: "destructive"});
            return;
        }
        if (receivedDate > expiryDate) {
            toast({ title: "Invalid Dates", description: "Received date cannot be after the expiry date.", variant: "destructive"});
            return;
        }
        onSubmit({ 
            id, 
            quantity: Number(quantity), 
            price: Number(price), 
            expiryDate: expiryDate.toISOString(), 
            receivedDate: receivedDate.toISOString() 
        });
    };

    if (!product) return null;

    return (
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{isEditing ? `Edit Batch ${batch?.id}` : `Add New Batch`} for {product.name}</DialogTitle>
                <DialogDescription>
                   {isEditing ? `Update the details for this batch.` : `Enter the quantity, price, received date, and expiry date for the new stock.`}
                </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 py-4">
                 <div className="space-y-2">
                    <Label htmlFor="batchId">Batch ID</Label>
                    <Input id="batchId" value={id} onChange={e => setId(e.target.value)} required disabled={isSubmitting || isEditing}/>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="quantity">Quantity</Label>
                        <Input id="quantity" type="number" value={quantity} onChange={e => setQuantity(Number(e.target.value))} required disabled={isSubmitting} min={1}/>
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="price">Price (₹)</Label>
                        <Input id="price" type="number" step="0.01" value={price} onChange={e => setPrice(Number(e.target.value))} required disabled={isSubmitting} min={0.01}/>
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="receivedDate">Received Date</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                    "w-full justify-start text-left font-normal",
                                    !receivedDate && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {receivedDate ? format(receivedDate, "PPP") : <span>Select date</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar
                                    mode="single"
                                    selected={receivedDate}
                                    onSelect={setReceivedDate}
                                    initialFocus
                                />
                            </PopoverContent>
                        </Popover>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="expiryDate">Expiry Date</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                    "w-full justify-start text-left font-normal",
                                    !expiryDate && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {expiryDate ? format(expiryDate, "PPP") : <span>Select date</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar
                                    mode="single"
                                    selected={expiryDate}
                                    onSelect={setExpiryDate}
                                    disabled={(date) => date < (receivedDate || new Date())}
                                    initialFocus
                                />
                            </PopoverContent>
                        </Popover>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div> : 'Save Batch'}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    )
}
