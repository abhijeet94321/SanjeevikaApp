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
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, PlusCircle, ArrowUpDown, Download, Upload } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addProduct, deleteProduct, updateProduct } from "@/lib/db";

type ProductWithSales = Product & { stockSold?: number };
type SortKey = keyof ProductWithSales | '';

export function InventoryTable({ initialProducts, onDataChange }: { initialProducts: ProductWithSales[], onDataChange: () => Promise<void> }) {
  const [products, setProducts] = React.useState<ProductWithSales[]>(initialProducts);
  const [isFormOpen, setFormOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ProductWithSales | null>(null);
  const [sortKey, setSortKey] = React.useState<SortKey>('');
  const [sortDirection, setSortDirection] = React.useState<'asc' | 'desc'>('asc');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);


  const handleSort = (key: keyof ProductWithSales) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const sortedProducts = React.useMemo(() => {
    if (!sortKey) return products;
    return [...products].sort((a, b) => {
      const aValue = a[sortKey];
      const bValue = b[sortKey];
      if (aValue === undefined || aValue === null) return 1;
      if (bValue === undefined || bValue === null) return -1;
      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [products, sortKey, sortDirection]);

  const handleAddOrEditProduct = async (productData: Omit<Product, 'id'> & { id?: string }) => {
    setIsSubmitting(true);
    try {
      if (editingProduct) {
        const productToUpdate = { ...editingProduct, ...productData, stockSold: editingProduct.stockSold || 0 };
        await updateProduct(productToUpdate as Product);
        toast({ title: "Product Updated", description: `${productToUpdate.name} has been successfully updated.` });
      } else {
        await addProduct(productData as Omit<Product, 'id'>);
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

  return (
    <div>
        <div className="flex justify-end gap-2 mb-4">
            <Button size="sm" variant="outline"><Upload className="h-4 w-4 mr-2" /> Import</Button>
            <Button size="sm" variant="outline"><Download className="h-4 w-4 mr-2" /> Export</Button>
            <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
                <DialogTrigger asChild>
                    <Button size="sm" onClick={() => setEditingProduct(null)}>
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
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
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
                    Stock Remained <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead>
                <Button variant="ghost" onClick={() => handleSort('stockSold')}>
                    Stock Sale <ArrowUpDown className="ml-2 h-4 w-4" />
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
            {sortedProducts.map((product) => (
              <TableRow key={product.id}>
                <TableCell className="font-medium">{product.name}</TableCell>
                <TableCell>{product.group}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <StockIndicator stock={product.stock} /> {product.stock}
                  </div>
                </TableCell>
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
      </div>
    </div>
  );
}

function ProductForm({ product, onSubmit, onClose, isSubmitting }: { product: ProductWithSales | null, onSubmit: (data: any) => void, onClose: () => void, isSubmitting: boolean }) {
    const [name, setName] = React.useState(product?.name || '');
    const [group, setGroup] = React.useState(product?.group || '');
    const [stock, setStock] = React.useState(product?.stock || 0);
    const [price, setPrice] = React.useState(product?.price || 0);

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
                    <Select onValueChange={setGroup} defaultValue={group} required disabled={isSubmitting}>
                        <SelectTrigger id="group">
                            <SelectValue placeholder="Select a group" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="North Zone">North Zone</SelectItem>
                            <SelectItem value="South Zone">South Zone</SelectItem>
                            <SelectItem value="East Zone">East Zone</SelectItem>
                            <SelectItem value="West Zone">West Zone</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="stock">Stock</Label>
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
