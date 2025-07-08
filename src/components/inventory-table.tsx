
"use client";

import * as React from "react";
import type { Product } from "@/lib/data";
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
import { MoreHorizontal, PlusCircle, ArrowUpDown, Download, Upload, Trash2, Search } from "lucide-react";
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
import { addProduct, deleteProduct, getProducts, getTransactions, updateProduct, deleteMultipleProducts } from "@/lib/db";
import { db } from "@/lib/firebase";
import { writeBatch, doc, collection } from "firebase/firestore";
import { ScrollArea } from "./ui/scroll-area";
import { Checkbox } from "./ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

type ProductWithSales = Product & { stockSold?: number };
type SortKey = keyof ProductWithSales | '';

function robustCsvParse(csvText: string): { headers: string[], data: Record<string, string>[] } {
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length === 0) return { headers: [], data: [] };

    const parseRow = (row: string): string[] => {
        const result: string[] = [];
        let currentField = '';
        let inQuotes = false;
        for (let i = 0; i < row.length; i++) {
            const char = row[i];
            if (char === '"') {
                if (inQuotes && i + 1 < row.length && row[i+1] === '"') {
                    currentField += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                result.push(currentField);
                currentField = '';
            } else {
                currentField += char;
            }
        }
        result.push(currentField);
        return result;
    };
    
    const rawHeaders = parseRow(lines.shift() || '');
    const headers = rawHeaders.map(h => h.toLowerCase().replace(/\s+/g, ''));
    
    const data = lines.map(line => {
        if (!line.trim()) return null;
        const values = parseRow(line);
        const rowData: Record<string, string> = {};
        headers.forEach((header, i) => {
            rowData[header] = values[i] || '';
        });
        return rowData;
    }).filter(d => d !== null) as Record<string, string>[];

    return { headers, data };
}


export function InventoryTable({ initialProducts, onDataChange, groups }: { initialProducts: ProductWithSales[], onDataChange: () => Promise<void>, groups: string[] }) {
  const [products, setProducts] = React.useState<ProductWithSales[]>(initialProducts);
  const [isFormOpen, setFormOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ProductWithSales | null>(null);
  const [sortKey, setSortKey] = React.useState<SortKey>('name');
  const [sortDirection, setSortDirection] = React.useState<'asc' | 'desc'>('asc');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [selectedRows, setSelectedRows] = React.useState<string[]>([]);
  const [isDeleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);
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

  const handleAddOrEditProduct = async (productFormData: { name: string, group: string, stock: number, price: number }) => {
    setIsSubmitting(true);
    try {
      if (editingProduct) {
        const stockSold = editingProduct.stockSold ?? 0;
        const newStockReceived = productFormData.stock + stockSold;
        const productToUpdate: Product = {
          ...editingProduct,
          ...productFormData,
          stockReceived: newStockReceived,
        };
        await updateProduct(productToUpdate);
        toast({ title: "Product Updated", description: `${productToUpdate.name} has been successfully updated.` });
      } else {
        const newProductData: Omit<Product, 'id'> = {
          ...productFormData,
          stockReceived: productFormData.stock,
        };
        await addProduct(newProductData);
        toast({ title: "Product Added", description: `Product has been successfully added.` });
      }
      await onDataChange();
      setFormOpen(false);
      setEditingProduct(null);
    } catch (error) {
       toast({ title: "Error", description: "Could not save the product.", variant: 'destructive' });
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
        await deleteProduct(productId);
        toast({ title: "Product Deleted", description: "The product has been removed.", variant: 'destructive' });
        await onDataChange();
    } catch (error) {
        toast({ title: "Error", description: "Could not delete the product.", variant: 'destructive' });
    }
  };

  const handleDeleteSelectedProducts = async () => {
    setIsSubmitting(true);
    try {
        await deleteMultipleProducts(selectedRows);
        toast({ title: "Products Deleted", description: `${selectedRows.length} products have been removed.`, variant: 'destructive' });
        setSelectedRows([]);
        await onDataChange();
    } catch (error) {
        toast({ title: "Error", description: "Could not delete the selected products.", variant: 'destructive' });
    } finally {
        setIsSubmitting(false);
        setDeleteConfirmOpen(false);
    }
  };
  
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

  const handleExportClick = () => {
    const headers = ['id', 'name', 'group', 'stock', 'stockReceived', 'price'];
    const csvRows = [
        headers.join(','),
        ...sortedAndFilteredProducts.map(p => [
            escapeCsvField(p.id), 
            escapeCsvField(p.name), 
            escapeCsvField(p.group), 
            escapeCsvField(p.stock), 
            escapeCsvField(p.stockReceived), 
            escapeCsvField(p.price)
        ].join(','))
    ];
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    const filename = filterGroup === 'all'
        ? 'verdant-sales-inventory.csv'
        : `verdant-sales-inventory-${filterGroup.toLowerCase().replace(/\s+/g, '-')}.csv`;
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    if (sortedAndFilteredProducts.length > 0) {
        toast({ title: "Export Successful", description: "Inventory CSV file has been downloaded." });
    } else {
        toast({ title: "Template Downloaded", description: "An empty inventory CSV template has been downloaded." });
    }
  };

  const handleImportChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsSubmitting(true);
    
    try {
      const text = await file.text();
      const { headers, data: rows } = robustCsvParse(text);
      if (rows.length === 0) {
          toast({ title: "File Empty", description: "The imported file has no data rows.", variant: "destructive" });
          return;
      }
      
      const [existingProducts, transactions] = await Promise.all([getProducts(), getTransactions()]);
      const existingProductsById = new Map(existingProducts.map(p => [p.id, p]));
      const productSales = transactions.flatMap(t => t.items).reduce((acc, item) => {
          acc[item.productId] = (acc[item.productId] || 0) + item.quantity;
          return acc;
      }, {} as Record<string, number>);
      
      const writeOperations: { type: 'update' | 'set', ref: any, data: any }[] = [];
      const importErrors: string[] = [];

      rows.forEach((rowData, index) => {
        try {
          const price = Number(rowData.price || '0');
          const stock = Number(rowData.stock || '0');
          const stockReceivedRaw = rowData.stockreceived || rowData.stockReceived;

          if (!rowData.name || !rowData.group) throw new Error(`Missing required fields (name, group).`);
          if (isNaN(price) || isNaN(stock)) throw new Error(`Invalid number for price or stock.`);

          const existingProduct = rowData.id ? existingProductsById.get(rowData.id) : undefined;
          
          if (existingProduct) {
            const stockSold = productSales[existingProduct.id] || 0;
            const stockReceived = stockReceivedRaw !== undefined ? Number(stockReceivedRaw) : (stock + stockSold);
            if (isNaN(stockReceived)) throw new Error('Invalid stockReceived value');

            const productData = { name: rowData.name, group: rowData.group, price, stock, stockReceived };
            const productRef = doc(db, 'products', existingProduct.id);
            writeOperations.push({ type: 'update', ref: productRef, data: productData });
          } else {
            const stockReceived = stockReceivedRaw !== undefined ? Number(stockReceivedRaw) : stock;
            if (isNaN(stockReceived)) throw new Error('Invalid stockReceived value');
            
            const newProductData: Omit<Product, 'id'> = { name: rowData.name, group: rowData.group, price, stock, stockReceived };
            const newProductRef = doc(collection(db, 'products'));
            writeOperations.push({ type: 'set', ref: newProductRef, data: newProductData });
          }
        } catch (error: any) {
           importErrors.push(`Row ${index + 2}: ${error.message}`);
        }
      });
      
      if (importErrors.length > 0) {
          console.error("Import errors:\n", importErrors.join('\n'));
      }

      if (writeOperations.length > 0) {
          const batchSize = 500;
          for (let i = 0; i < writeOperations.length; i += batchSize) {
              const batch = writeBatch(db);
              const chunk = writeOperations.slice(i, i + batchSize);
              chunk.forEach(op => {
                  if (op.type === 'update') batch.update(op.ref, op.data);
                  else batch.set(op.ref, op.data);
              });
              await batch.commit();
          }
      }

      const successCount = writeOperations.length;
      const errorCount = importErrors.length;
      
      if (errorCount > 0) {
        toast({
              variant: "destructive",
              title: "Partial Import Complete",
              description: `${successCount} products imported/updated, ${errorCount} rows failed. See console for details.`,
          });
      } else if (successCount > 0) {
          toast({ title: "Import Successful", description: `${successCount} products have been imported/updated.` });
      } else {
           toast({ title: "No Changes", description: "The imported file did not contain any new or updated products." });
      }
      
      if (successCount > 0) {
          await onDataChange();
      }

    } catch (error: any) {
      let description = error.message || "An unexpected error occurred during import.";
      if (error?.code === 'permission-denied') {
          description = "Permission denied. This is likely due to Firestore security rules. Please check your project's rules in the Firebase console.";
          console.error("Firestore Permission Denied:", error);
      }
      toast({ 
          title: "Import Failed", 
          description,
          variant: 'destructive',
          duration: 9000
      });
    } finally {
      setIsSubmitting(false);
      if (fileInputRef.current) {
          fileInputRef.current.value = "";
      }
    }
  };

  const handleSelectAll = (checked: boolean) => {
    setSelectedRows(checked ? sortedAndFilteredProducts.map(p => p.id) : []);
  };
  
  const handleSelectRow = (id: string, checked: boolean) => {
    setSelectedRows(prev => checked ? [...prev, id] : prev.filter(rowId => rowId !== id));
  };
  
  const isAllSelected = selectedRows.length > 0 && selectedRows.length === sortedAndFilteredProducts.length;

  return (
    <div>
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
                <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isSubmitting}>
                <Upload className="h-4 w-4 mr-2" /> Import
                </Button>
                <Button size="sm" variant="outline" onClick={handleExportClick} disabled={isSubmitting}>
                <Download className="h-4 w-4 mr-2" /> Export
                </Button>
                <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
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
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleImportChange} 
        className="hidden" 
        accept=".csv,text/csv"
      />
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
              <TableHead>
                <Button variant="ghost" onClick={() => handleSort('stockReceived')}>
                    Stock Received <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead>
                <Button variant="ghost" onClick={() => handleSort('stockSold')}>
                    Stock Sold <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead className="text-right">
                <Button variant="ghost" onClick={() => handleSort('price')}>
                    Price <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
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
                <TableCell>{product.stockReceived}</TableCell>
                <TableCell>{product.stockSold ?? 0}</TableCell>
                <TableCell className="text-right">₹{product.price.toFixed(2)}</TableCell>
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
                        Edit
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
                    This action cannot be undone. This will permanently delete {selectedRows.length} product(s).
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
    </div>
  );
}

function ProductForm({ product, onSubmit, onClose, isSubmitting }: { product: ProductWithSales | null, onSubmit: (data: any) => void, onClose: () => void, isSubmitting: boolean }) {
    const [name, setName] = React.useState(product?.name || '');
    const [group, setGroup] = React.useState(product?.group || '');
    const [stock, setStock] = React.useState(product?.stock ?? 0);
    const [price, setPrice] = React.useState(product?.price || 0);
    
    React.useEffect(() => {
        if (product) {
            setName(product.name);
            setGroup(product.group);
            setStock(product.stock);
            setPrice(product.price);
        } else {
            setName('');
            setGroup('');
            setStock(0);
            setPrice(0);
        }
    }, [product]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSubmit({ name, group, stock: Number(stock), price: Number(price) });
    };

    return (
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{product ? "Edit Product" : "Add New Product"}</DialogTitle>
                <DialogDescription>
                    {product ? "Update the details of the existing product." : "Fill in the details for the new product."}
                </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 py-4">
                <div className="space-y-2">
                    <Label htmlFor="name">Product Name</Label>
                    <Input id="name" value={name} onChange={e => setName(e.target.value)} required disabled={isSubmitting} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="group">Group</Label>
                    <Input id="group" value={group} onChange={e => setGroup(e.target.value)} required disabled={isSubmitting} placeholder="e.g. Group 1" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="stock">Current Stock</Label>
                        <Input id="stock" type="number" value={stock} onChange={e => setStock(Number(e.target.value))} required disabled={isSubmitting} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="price">Price (₹)</Label>
                        <Input id="price" type="number" step="0.01" value={price} onChange={e => setPrice(Number(e.target.value))} required disabled={isSubmitting} />
                    </div>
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
