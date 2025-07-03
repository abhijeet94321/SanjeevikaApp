import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { WifiOff } from 'lucide-react';

export function FirebaseStatus() {
    const isConnected = !!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

    if (isConnected) {
        return null;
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
