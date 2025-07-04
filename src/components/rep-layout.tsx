
"use client";
import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { SidebarProvider, Sidebar, SidebarTrigger, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuItem, SidebarMenuButton, useSidebar } from '@/components/ui/sidebar';
import { Logo } from '@/components/logo';
import { UserNav } from '@/components/user-nav';
import { Home, ShoppingCart, ListCollapse, User } from 'lucide-react';
import { FirebaseStatus } from './firebase-status';

const RepNavMenu = () => {
    const pathname = usePathname();
    const { setOpenMobile } = useSidebar();
    const closeSidebar = () => setOpenMobile(false);

    return (
        <SidebarMenu className="p-2">
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/dashboard'} tooltip="Dashboard">
                <Link href="/dashboard" onClick={closeSidebar}>
                <Home />
                <span>Dashboard</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/sales'} tooltip="New Sale">
                <Link href="/sales" onClick={closeSidebar}>
                <ShoppingCart />
                <span>New Sale</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/transactions'} tooltip="Transactions">
                <Link href="/transactions" onClick={closeSidebar}>
                <ListCollapse />
                <span>Transactions</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname.startsWith('/dashboard/profile')} tooltip="Profile">
                <Link href="/dashboard/profile" onClick={closeSidebar}>
                <User />
                <span>Profile</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    );
};

export function RepLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);
  
  if (loading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <Sidebar>
          <SidebarContent>
            <SidebarHeader>
              <div className="group-data-[collapsible=icon]:hidden">
                <Logo />
              </div>
            </SidebarHeader>
            <RepNavMenu />
          </SidebarContent>
        </Sidebar>
        <div className="flex-1 flex flex-col">
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6 sm:pt-4">
            <SidebarTrigger className="md:hidden" />
            <div className="flex-1">
              <h2 className="text-xl font-semibold truncate">
                Welcome, {user.name}! ({user.group})
              </h2>
            </div>
            <FirebaseStatus />
            <UserNav />
          </header>
          <main className="flex-1 px-4 sm:px-6">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
