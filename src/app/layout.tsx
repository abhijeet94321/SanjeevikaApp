
import type {Metadata, Viewport} from 'next';
import './globals.css';
import { AuthProvider } from '@/components/auth-provider';
import { Toaster } from "@/components/ui/toaster"

export const metadata: Metadata = {
  title: 'Sanjeevika',
  description: 'Sales Management App for Sanjeevika',
  manifest: '/manifest.json',
  icons: {
    icon: 'https://raw.githubusercontent.com/abhijeet94321/sanjeevika-assets/main/logo.png',
    apple: 'https://raw.githubusercontent.com/abhijeet94321/sanjeevika-assets/main/logo.png',
  },
};

export const viewport: Viewport = {
  themeColor: "#7CB342",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter&display=swap" rel="stylesheet"></link>
      </head>
      <body className="font-body antialiased">
        <AuthProvider>
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
