'use client'
 
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
 
  let message = "Something went wrong. Please try again."
  if (error.message.includes("permission-denied") || error.message.includes("PERMISSION_DENIED")) {
    message = "Permission Denied. Your app does not have access to the database. This is likely caused by your project's Firestore security rules."
  } else if (error.message.includes("offline")) {
      message = "You appear to be offline. Please check your internet connection."
  }
 
  return (
    <div className="flex items-center justify-center h-[calc(100vh-10rem)]">
        <Card className="w-full max-w-md">
            <CardHeader className="text-center">
                <div className="mx-auto bg-destructive/10 p-3 rounded-full w-fit">
                    <AlertTriangle className="h-8 w-8 text-destructive" />
                </div>
                <CardTitle className="mt-4">Oops! An Error Occurred</CardTitle>
                <CardDescription>{message}</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
                <Button onClick={() => reset()}>
                    Try again
                </Button>
            </CardContent>
        </Card>
    </div>
  )
}
