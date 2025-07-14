
'use client';

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { BellRing, CalendarClock } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { Badge } from './ui/badge';
import Image from 'next/image';
import { ScrollArea } from './ui/scroll-area';

type ExpiringProduct = {
  productName: string;
  quantity: number;
  expiryDate: string;
};

type ExpiryAlertProps = {
  expiringProducts: ExpiringProduct[];
};

export function ExpiryAlert({ expiringProducts }: ExpiryAlertProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  React.useEffect(() => {
    // Open the dialog only if there are expiring products
    if (expiringProducts.length > 0) {
      setIsOpen(true);
    }
  }, [expiringProducts]);

  if (expiringProducts.length === 0) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center flex-col text-center gap-4 mb-4">
             <div className="bg-amber-100 dark:bg-amber-900/50 p-3 rounded-full">
                <CalendarClock className="h-10 w-10 text-amber-500" />
            </div>
            <DialogTitle className="text-2xl font-bold">Heads Up! Products Expiring Soon</DialogTitle>
            <DialogDescription className="text-base">
              You have {expiringProducts.length} product batch(es) expiring within the next 30 days.
            </DialogDescription>
          </div>
        </DialogHeader>
        
        <ScrollArea className="max-h-80 pr-4">
            <div className="space-y-3">
                {expiringProducts.map((p, index) => (
                    <div key={index} className="flex items-center justify-between p-3 rounded-lg border bg-secondary/50">
                        <div>
                            <p className="font-semibold">{p.productName}</p>
                            <p className="text-sm text-muted-foreground">{p.quantity} units</p>
                        </div>
                        <Badge variant="outline" className="text-amber-600 border-amber-500">
                           Expires {formatDistanceToNow(new Date(p.expiryDate), { addSuffix: true })}
                        </Badge>
                    </div>
                ))}
            </div>
        </ScrollArea>
        
        <Button onClick={() => setIsOpen(false)} className="w-full mt-4">
            Okay, got it
        </Button>
      </DialogContent>
    </Dialog>
  );
}
