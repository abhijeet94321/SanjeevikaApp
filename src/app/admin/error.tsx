'use client'
 
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { AlertTriangle } from 'lucide-react'
import { useEffect } from 'react'
 
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])
 
  let title = "Oops! An Error Occurred";
  let message = "Something went wrong. Please try again.";
  let instructions: React.ReactNode | null = null;
  
  if (error.message.includes("permission-denied") || error.message.includes("PERMISSION_DENIED")) {
    title = "Permission Denied";
    message = "Your app cannot access the Firestore database. This is likely caused by your project's security rules, which deny all access by default."
    instructions = (
        <div className="mt-4 bg-muted p-4 rounded-md text-sm text-left">
            <p className="font-semibold">How to fix this:</p>
            <ol className="list-decimal list-inside mt-2 space-y-1">
                <li>Go to the <span className="font-mono">Firestore Database</span> section in your Firebase Console.</li>
                <li>Click on the <span className="font-mono">Rules</span> tab.</li>
                <li>
                    Replace the default rule <code className="bg-destructive/20 p-1 rounded">allow read, write: if false;</code> with <code className="bg-primary/20 p-1 rounded">allow read, write: if true;</code> for development.
                </li>
                <li>Click <span className="font-mono">Publish</span>.</li>
            </ol>
            <p className="mt-3 text-xs text-muted-foreground">Note: These permissive rules are for development only and are not secure for production.</p>
        </div>
    );
  } else if (error.message.includes("offline")) {
      message = "You appear to be offline. Please check your internet connection."
  }
 
  return (
    <div className="flex items-center justify-center h-[calc(100vh-10rem)]">
        <Card className="w-full max-w-lg">
            <CardHeader className="text-center">
                <div className="mx-auto bg-destructive/10 p-3 rounded-full w-fit">
                    <AlertTriangle className="h-8 w-8 text-destructive" />
                </div>
                <CardTitle className="mt-4">{title}</CardTitle>
                <CardDescription>{message}</CardDescription>
            </CardHeader>
            <CardContent>
                {instructions}
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={() => reset()}>
                    Try again
                </Button>
            </CardFooter>
        </Card>
    </div>
  )
}
