
import { Logo } from '@/components/logo';
import { WifiOff } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="flex h-screen flex-col items-center justify-center bg-background p-4 text-center">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="mx-auto bg-destructive/10 p-4 rounded-full w-fit mb-4">
        <WifiOff className="h-10 w-10 text-destructive" />
      </div>
      <h1 className="text-2xl font-bold text-foreground mb-2">You're Currently Offline</h1>
      <p className="text-muted-foreground max-w-md">
        It looks like you've lost your connection. This app has offline capabilities, and any sales you make will be synced automatically once you're back online.
      </p>
    </div>
  );
}
