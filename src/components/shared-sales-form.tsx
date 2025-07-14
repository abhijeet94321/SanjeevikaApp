
"use client";

import * as React from 'react';
import { useAuth } from '@/hooks/use-auth';
import type { Product, Transaction, Batch } from '@/lib/data';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Calendar as CalendarIcon, Trash2, Download, Search, Minus, Plus } from 'lucide-react';
import Image from 'next/image';
import { addTransaction } from '@/lib/db';
import { ScrollArea } from './ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Calendar } from './ui/calendar';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useRouter } from 'next/navigation';
import { revalidateSalesPaths } from '@/app/actions/revalidate';

type CartItem = {
  product: Product;
  quantity: number;
  price: number; // Price at the time of adding to cart
};

export function SharedSalesForm({ allProducts, groups }: { allProducts: Product[], groups: string[] }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const isUserAdmin = user?.role === 'admin';
  const initialGroup = isUserAdmin ? 'all' : user?.group;

  const [selectedGroup, setSelectedGroup] = React.useState<string | undefined>(initialGroup);
  const [productsInView, setProductsInView] = React.useState<Product[]>([]);
  const [cart, setCart] = React.useState<CartItem[]>([]);
  const [buyerName, setBuyerName] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<'Cash' | 'Online'>('Cash');
  const [saleDate, setSaleDate] = React.useState<Date>(new Date());
  const [isQrOpen, setQrOpen] = React.useState(false);
  const [onlinePaymentSuccess, setOnlinePaymentSuccess] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  
  React.useEffect(() => {
    if (selectedGroup) {
      if (selectedGroup === 'all' && isUserAdmin) {
        setProductsInView(allProducts);
      } else {
        setProductsInView(allProducts.filter(p => p.group === selectedGroup));
      }
    } else {
      setProductsInView([]);
    }
  }, [selectedGroup, allProducts, isUserAdmin]);
  
  // When group changes, filter cart to remove items not in the new group
  React.useEffect(() => {
    setCart(prevCart => prevCart.filter(item => productsInView.some(p => p.id === item.product.id)));
  }, [productsInView]);


  const searchedProducts = productsInView.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getFEFOBatch = (product: Product): Batch | undefined => {
    if (!product.batches || product.batches.length === 0) {
      return undefined;
    }
    // Filter for batches with stock and sort by expiry date
    return product.batches
      .filter(b => b.quantity > 0)
      .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime())[0];
  };

  const addToCart = (productId: string) => {
    const product = productsInView.find(p => p.id === productId);
    if (!product) return;
    
    const fefoBatch = getFEFOBatch(product);
    if (!fefoBatch) {
      toast({ variant: 'destructive', title: "Out of stock" });
      return;
    }

    const existingItem = cart.find(item => item.product.id === productId);
    if (!existingItem) {
      if (product.stock > 0) {
        setCart([...cart, { product, quantity: 1, price: fefoBatch.price }]);
      }
    }
  };

  const updateQuantity = (productId: string, quantity: number) => {
    const product = allProducts.find(p => p.id === productId); // Check against allProducts
    if (!product) return;

    if (quantity < 0) {
      return; // Do nothing for negative values
    }

    if (quantity > product.stock) {
      toast({ variant: 'destructive', title: "Not enough stock", description: `Quantity has been set to the maximum available: ${product.stock}` });
      setCart(cart.map(item => item.product.id === productId ? { ...item, quantity: product.stock } : item));
      return;
    }
    
    setCart(cart.map(item => item.product.id === productId ? { ...item, quantity } : item));
  };

  const removeFromCart = (productId: string) => {
    setCart(cart.filter(item => item.product.id !== productId));
  };
  
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  React.useEffect(() => {
    if (paymentMethod === 'Online' && total > 0) {
        setOnlinePaymentSuccess(false);
        setQrOpen(true);
    }
  }, [paymentMethod, total]);

  const onPaymentMethodChange = (value: 'Cash' | 'Online') => {
      if (value === 'Online' && total === 0) {
        toast({
            variant: 'destructive',
            title: 'Cart is empty',
            description: 'Please add items to your cart before selecting online payment.',
        });
        return;
      }
      setPaymentMethod(value);
  }

  const getSaleGroup = () => {
    if (isUserAdmin) {
      // If admin and cart has items from one group, use that group
      const cartGroups = new Set(cart.map(item => item.product.group));
      if (cartGroups.size === 1) {
        return cartGroups.values().next().value;
      }
      // If multiple groups or no items, prompt admin to resolve (or handle as per business logic)
      // For now, we'll prevent sale if ambiguous
      return null;
    }
    return user?.group;
  }

  const processSale = async (method: 'Cash' | 'Online') => {
      setIsProcessing(true);
      const saleGroup = getSaleGroup();
      
      if (!saleGroup) {
          toast({
              variant: 'destructive',
              title: "Cannot Process Sale",
              description: "Admin sales must contain items from a single group. Please adjust your cart."
          });
          setIsProcessing(false);
          return;
      }

      try {
        const transactionPayload: Omit<Transaction, 'id'> = {
            date: saleDate.toISOString(),
            items: cart
              .filter(item => item.quantity > 0)
              .map(item => ({
                productId: item.product.id,
                name: item.product.name,
                quantity: item.quantity,
                price: item.price,
            })),
            total,
            paymentMethod: method,
            rep: user!.name,
            group: saleGroup,
        };

        if (buyerName) {
            (transactionPayload as Transaction).buyerName = buyerName;
        }
        
        await addTransaction(transactionPayload);
        
        await revalidateSalesPaths(user?.role === 'admin');

        toast({ title: "Sale Processed!", description: `${method} sale of ₹${total.toFixed(2)} completed.` });
        
        // Reset form state
        setCart([]);
        setBuyerName('');
        setSaleDate(new Date());
        setPaymentMethod('Cash');
        
        // Refresh the page to show updated data from server components
        router.refresh();

      } catch (error) {
          console.error("Sale processing failed:", error);
          const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
          toast({ variant: 'destructive', title: "Sale Failed", description: errorMessage });
      } finally {
          setIsProcessing(false);
      }
  }

  const handleProcessSale = async () => {
    if (cart.length === 0 || cart.every(item => item.quantity === 0)) {
      toast({ variant: 'destructive', title: "Cart is empty", description: "Please add products with a quantity greater than 0." });
      return;
    }
    if (paymentMethod === 'Cash') {
      await processSale('Cash');
    }
  };
  
  const handleQrPaymentSuccess = async () => {
     await processSale('Online');
     setOnlinePaymentSuccess(true);
     setQrOpen(false);
  }

  const handleQrDialogChange = (open: boolean) => {
    setQrOpen(open);
    if (!open && !onlinePaymentSuccess) {
      // If dialog is closed without success, switch back to cash.
      setPaymentMethod('Cash');
      toast({ title: "Payment Switched to Cash", description: "Online payment was cancelled." });
    }
  }
  
  const escapeCsvField = (field: any): string => {
    if (field === null || field === undefined) {
        return '';
    }
    const stringField = String(field);
    if (stringField.search(/("|,|\\n)/g) >= 0) {
        return `"${stringField.replace(/"/g, '""')}"`;
    }
    return stringField;
  };

  const handleExportInventory = () => {
    if (productsInView.length === 0) {
        toast({
            variant: 'destructive',
            title: 'No Inventory to Export',
            description: 'There are no products available for the selected group.',
        });
        return;
    }

    const headers = ['id', 'name', 'group', 'stock', 'price_of_first_expiring_batch'];
    const csvRows = [
        headers.join(','),
        ...productsInView.map(p => {
            const fefoBatch = getFEFOBatch(p);
            return [
            escapeCsvField(p.id), 
            escapeCsvField(p.name), 
            escapeCsvField(p.group), 
            escapeCsvField(p.stock), 
            escapeCsvField(fefoBatch ? fefoBatch.price : 'N/A')
        ].join(',')})
    ];
    
    const csvContent = csvRows.join('\\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    const filename = `sanjeevika-inventory-${selectedGroup?.toLowerCase().replace(/\\s+/g, '-')}.csv`;
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast({ title: "Export Successful", description: "Your group's inventory has been downloaded." });
  };

  return (
    <>
      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-2/3">
          <Card className="shadow-none border-0 rounded-none lg:border lg:rounded-lg lg:shadow-sm">
            <CardHeader>
              <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-2">
                <div>
                  <CardTitle>Create a New Sale</CardTitle>
                  <CardDescription>Select products to start a new transaction.</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={handleExportInventory} className="w-full sm:w-auto" disabled={!selectedGroup}>
                  <Download className="mr-2 h-4 w-4" />
                  Export Inventory
                </Button>
              </div>
              <div className="pt-4 space-y-4">
                {isUserAdmin && (
                  <div className='space-y-2'>
                    <Label htmlFor="group-select">Filter by Group (Optional)</Label>
                    <Select value={selectedGroup} onValueChange={setSelectedGroup}>
                      <SelectTrigger id="group-select">
                        <SelectValue placeholder="Select a group to start" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Groups</SelectItem>
                        {groups.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder="Search products..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9"
                    disabled={!selectedGroup}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
               {!selectedGroup && !isUserAdmin ? (
                 <div className="flex justify-center items-center h-48">
                   <p className="text-muted-foreground">No group assigned. Please contact an admin.</p>
                 </div>
               ) : (
                <ScrollArea className="h-[45vh] lg:h-[calc(100vh-26rem)]">
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 pr-4">
                      {searchedProducts.map(p => {
                          const fefoBatch = getFEFOBatch(p);
                          return (
                          <Card key={p.id} className="flex flex-col">
                              <CardHeader className="p-3 flex-grow">
                                  <div className='min-h-[2.5rem]'>
                                    <CardTitle className="text-base font-semibold leading-tight">{p.name}</CardTitle>
                                  </div>
                                  <div className="mt-2">
                                      <CardDescription>Stock: {p.stock}</CardDescription>
                                      <p className="font-semibold text-lg pt-1">
                                          {fefoBatch ? `₹${fefoBatch.price.toFixed(2)}` : 'N/A'}
                                      </p>
                                  </div>
                              </CardHeader>
                              <CardFooter className="p-3 pt-0">
                                  <Button 
                                      className="w-full"
                                      size="sm"
                                      onClick={() => addToCart(p.id)}
                                      disabled={p.stock === 0 || !!cart.find(item => item.product.id === p.id)}
                                  >
                                      {cart.find(item => item.product.id === p.id) ? 'Added' : 'Add to Cart'}
                                  </Button>
                              </CardFooter>
                          </Card>
                      )})}
                      {searchedProducts.length === 0 && (
                          <div className="text-muted-foreground col-span-full text-center py-4">
                              No products found.
                          </div>
                      )}
                  </div>
                </ScrollArea>
               )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:w-1/3">
          <Card className="lg:sticky lg:top-4">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Cart</Label>
                  <ScrollArea className="h-48 rounded-md border">
                    {cart.length > 0 ? (
                        <div className="p-2 space-y-2">
                          {cart.map(item => (
                              <div key={item.product.id} className="flex items-center gap-2 p-2 rounded-lg border">
                                  <div className="flex-1">
                                      <p className="font-medium text-sm">{item.product.name}</p>
                                      <p className="text-xs text-muted-foreground">₹{item.price.toFixed(2)}</p>
                                  </div>
                                  
                                  <div className="flex items-center border rounded-md">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8"
                                      onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                                      disabled={item.quantity <= 1}
                                    >
                                      <Minus className="h-4 w-4" />
                                    </Button>
                                    <Input
                                      type="number"
                                      className="w-12 h-8 text-center p-0 border-0 bg-transparent focus-visible:ring-0 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                      value={item.quantity}
                                      onChange={(e) => updateQuantity(item.product.id, parseInt(e.target.value) || 0)}
                                      min={1}
                                      max={item.product.stock}
                                    />
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8"
                                      onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                                      disabled={item.quantity >= item.product.stock}
                                    >
                                      <Plus className="h-4 w-4" />
                                    </Button>
                                  </div>

                                  <p className="w-20 font-medium text-right text-sm">₹{(item.price * item.quantity).toFixed(2)}</p>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeFromCart(item.product.id)}>
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                              </div>
                          ))}
                        </div>
                    ) : (
                        <div className="flex h-full items-center justify-center">
                          <p className="text-center text-muted-foreground">Cart is empty</p>
                        </div>
                    )}
                  </ScrollArea>
               </div>

                <div className="space-y-2">
                    <Label htmlFor="sale-date">Sale Date</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={cn(
                            "w-full justify-start text-left font-normal",
                            !saleDate && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {saleDate ? format(saleDate, "PPP") : <span>Select date</span>}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                        <Calendar
                            mode="single"
                            selected={saleDate}
                            onSelect={(date) => date && setSaleDate(date)}
                            disabled={(date) =>
                                date > new Date() || date < new Date(new Date().setHours(0, 0, 0, 0))
                            }
                            initialFocus
                        />
                        </PopoverContent>
                    </Popover>
                </div>
               <div className="space-y-2">
                  <Label htmlFor="buyer-name">Buyer Name (Optional)</Label>
                  <Input id="buyer-name" value={buyerName} onChange={e => setBuyerName(e.target.value)} placeholder="John Doe"/>
               </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <RadioGroup value={paymentMethod} onValueChange={(v) => onPaymentMethodChange(v as 'Cash' | 'Online')} className="flex gap-4">
                  <Label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="Cash" /> Cash</Label>
                  <Label className="flex items-center gap-2 cursor-pointer"><RadioGroupItem value="Online" /> Online</Label>
                </RadioGroup>
              </div>
              <div className="flex justify-between font-bold text-lg">
                <span>Total:</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
            </CardContent>
            <CardFooter>
              <Button 
                className="w-full" 
                onClick={handleProcessSale} 
                disabled={cart.length === 0 || isProcessing || paymentMethod === 'Online'}>
                {isProcessing 
                    ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div> 
                    : paymentMethod === 'Online' 
                        ? 'Scan QR in Popup' 
                        : 'Process Sale'
                }
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
      <Dialog open={isQrOpen} onOpenChange={handleQrDialogChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Scan to Pay</DialogTitle>
            <DialogDescription>
              Please scan the QR code with your payment app to complete the transaction of ₹{total.toFixed(2)}.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center p-4">
            <Image data-ai-hint="qr code" src="https://github.com/abhijeet94321/sanjeevika-assets/raw/main/111.jpg" alt="Scan to Pay QR Code" width={300} height={300} />
          </div>
          <Button onClick={handleQrPaymentSuccess} className="w-full" disabled={isProcessing}>
            {isProcessing ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div> : 'Confirm Payment & Process Sale'}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
