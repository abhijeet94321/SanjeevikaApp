"use client";
import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { SidebarProvider, Sidebar, SidebarTrigger, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuItem, SidebarMenuButton, useSidebar } from '@/components/ui/sidebar';
import { Logo } from '@/components/logo';
import { UserNav } from '@/components/user-nav';
import { Home, Package, Bot, History, Users, ShoppingCart } from 'lucide-react';
import { FirebaseStatus } from '@/components/firebase-status';

const AdminNavMenu = () => {
    const pathname = usePathname();
    const { setOpenMobile } = useSidebar();
    const closeSidebar = () => setOpenMobile(false);

    return (
        <SidebarMenu className="p-2">
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/admin/dashboard'} tooltip="Dashboard">
                <Link href="/admin/dashboard" onClick={closeSidebar}>
                <Home />
                <span>Dashboard</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/admin/sales'} tooltip="New Sale">
                <Link href="/admin/sales" onClick={closeSidebar}>
                <ShoppingCart />
                <span>New Sale</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/admin/inventory'} tooltip="Inventory">
                <Link href="/admin/inventory" onClick={closeSidebar}>
                <Package />
                <span>Inventory</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/admin/transactions'} tooltip="Transactions">
                <Link href="/admin/transactions" onClick={closeSidebar}>
                <History />
                <span>Transactions</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/admin/users'} tooltip="Users">
                <Link href="/admin/users" onClick={closeSidebar}>
                <Users />
                <span>Users</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={pathname === '/admin/reports'} tooltip="AI Reports">
                <Link href="/admin/reports" onClick={closeSidebar}>
                <Bot />
                <span>AI Reports</span>
                </Link>
            </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    );
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace('/login');
      } else if (user.role !== 'admin') {
        router.replace('/dashboard');
      }
    }
  }, [user, loading, router]);
  
  if (loading || !user || user.role !== 'admin') {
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
            <AdminNavMenu />
          </SidebarContent>
        </Sidebar>
        <div className="flex-1 flex flex-col">
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6 sm:pt-4">
            <SidebarTrigger className="md:hidden" />
            <div className="flex-1" />
            <FirebaseStatus />
            <UserNav />
          </header>
          <main className="flex-1 px-4 sm:px-6">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
