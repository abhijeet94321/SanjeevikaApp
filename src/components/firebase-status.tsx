'use client';

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Wifi, WifiOff } from 'lucide-react';
import React from "react";

export function FirebaseStatus() {
    const [isConnected, setIsConnected] = React.useState<boolean | null>(null);

    React.useEffect(() => {
      // We check for the project ID in a useEffect to ensure it runs on the client
      // where process.env.NEXT_PUBLIC_... variables are available.
      setIsConnected(!!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
    }, []);

    if (isConnected === null) {
      // Don't render anything on the server or before the client-side check.
      // This prevents hydration mismatches.
      return null;
    }

    if (isConnected) {
        return (
            <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger>
                        <Badge className="flex items-center gap-2 border-transparent bg-green-500 text-primary-foreground hover:bg-green-500/80">
                            <Wifi className="h-3 w-3" />
                            <span>Connected</span>
                        </Badge>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>App is connected to your Firebase project.</p>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        );
    }

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger>
                    <Badge variant="destructive" className="flex items-center gap-2">
                        <WifiOff className="h-3 w-3" />
                        <span>Offline</span>
                    </Badge>
                </TooltipTrigger>
                <TooltipContent>
                    <p>App not connected to Firebase.</p>
                    <p>Please add your credentials to the .env file.</p>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
