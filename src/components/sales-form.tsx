"use client";

import * as React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Product } from '@/lib/data';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Trash2 } from 'lucide-react';
import Image from 'next/image';

type CartItem = {
  product: Product;
  quantity: number;
};

export function SalesForm({ allProducts }: { allProducts: Product[] }) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [cart, setCart] = React.useState<CartItem[]>([]);
  const [buyerName, setBuyerName] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<'Cash' | 'Online'>('Cash');
  const [isQrOpen, setQrOpen] = React.useState(false);
  const [onlinePaymentSuccess, setOnlinePaymentSuccess] = React.useState(false);
  
  const availableProducts = user ? allProducts.filter(p => p.group === user.group) : [];

  const addToCart = (productId: string) => {
    const product = availableProducts.find(p => p.id === productId);
    if (!product) return;
    
    const existingItem = cart.find(item => item.product.id === productId);
    if (!existingItem) {
      setCart([...cart, { product, quantity: 1 }]);
    }
  };

  const updateQuantity = (productId: string, quantity: number) => {
    const product = availableProducts.find(p => p.id === productId);
    if (!product || quantity < 1 || quantity > product.stock) {
      toast({ variant: 'destructive', title: "Invalid quantity" });
      return;
    }
    setCart(cart.map(item => item.product.id === productId ? { ...item, quantity } : item));
  };

  const removeFromCart = (productId: string) => {
    setCart(cart.filter(item => item.product.id !== productId));
  };
  
  const total = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const processCashSale = () => {
      console.log("Processing cash sale:", { cart, buyerName, total });
      toast({ title: "Sale Processed!", description: `Cash sale of ₹${total.toFixed(2)} completed.` });
      setCart([]);
      setBuyerName('');
  }

  const handleProcessSale = () => {
    if (cart.length === 0) {
      toast({ variant: 'destructive', title: "Cart is empty" });
      return;
    }

    if (paymentMethod === 'Online') {
      setOnlinePaymentSuccess(false);
      setQrOpen(true);
    } else {
      processCashSale();
    }
  };
  
  const handleQrPaymentSuccess = () => {
     console.log("Processing online sale:", { cart, buyerName, total });
     toast({ title: "Sale Processed!", description: `Online payment of ₹${total.toFixed(2)} successful.` });
     setOnlinePaymentSuccess(true);
     setQrOpen(false);
     setCart([]);
     setBuyerName('');
  }

  const handleQrDialogChange = (open: boolean) => {
    setQrOpen(open);
    if (!open && paymentMethod === 'Online' && !onlinePaymentSuccess) {
      setPaymentMethod('Cash');
      toast({ title: "Payment Switched to Cash", description: "Online payment was cancelled. You can now process as a cash sale." });
    }
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Create a New Sale</CardTitle>
              <CardDescription>Select products to start a new transaction.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {availableProducts.map(p => (
                      <Card key={p.id} className="flex flex-col">
                          <CardHeader className="p-3">
                              <CardTitle className="text-base">{p.name}</CardTitle>
                              <CardDescription>Stock: {p.stock}</CardDescription>
                          </CardHeader>
                          <CardContent className="p-3 pt-0 flex-grow">
                              <p className="font-semibold text-lg">₹{p.price.toFixed(2)}</p>
                          </CardContent>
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
                  ))}
               </div>
               
               <div className="space-y-2 pt-4">
                  <Label>Cart</Label>
                  {cart.length > 0 ? (
                      cart.map(item => (
                          <div key={item.product.id} className="flex items-center gap-4 p-2 rounded-lg border">
                              <div className="flex-1">
                                  <p className="font-medium">{item.product.name}</p>
                                  <p className="text-sm text-muted-foreground">₹{item.product.price.toFixed(2)}</p>
                              </div>
                              <Input 
                                  type="number" 
                                  className="w-20"
                                  value={item.quantity}
                                  onChange={e => updateQuantity(item.product.id, parseInt(e.target.value))}
                                  min={1}
                                  max={item.product.stock}
                              />
                               <p className="w-24 font-medium text-right">₹{(item.product.price * item.quantity).toFixed(2)}</p>
                              <Button variant="ghost" size="icon" onClick={() => removeFromCart(item.product.id)}>
                                  <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                          </div>
                      ))
                  ) : (
                      <p className="text-center text-muted-foreground py-8">Cart is empty</p>
                  )}
               </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="space-y-2">
                  <Label htmlFor="buyer-name">Buyer Name (Optional)</Label>
                  <Input id="buyer-name" value={buyerName} onChange={e => setBuyerName(e.target.value)} placeholder="John Doe"/>
               </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <RadioGroup value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)} className="flex gap-4">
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
              <Button className="w-full" onClick={handleProcessSale} disabled={cart.length === 0}>
                Process Sale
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
            <Image src="https://placehold.co/300x300.png" alt="QR Code" width={300} height={300} data-ai-hint="qr code"/>
          </div>
          <Button onClick={handleQrPaymentSuccess}>Mark as Paid</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
