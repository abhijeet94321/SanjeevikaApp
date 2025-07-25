
'use client';
import React, { useMemo } from 'react';
import { useData } from '@/components/auth-provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserManagement } from "@/components/user-management";

export default function UsersPage() {
  const { users, products, transactions } = useData();

  const uniqueGroups = useMemo(() => {
    const productGroups = products.map(p => p.group);
    const transactionGroups = transactions.map(t => t.group);
    const userGroups = users.filter(u => u.role === 'representative' && u.group).map(u => u.group as string);
    return [...new Set([...productGroups, ...transactionGroups, ...userGroups])].sort();
  }, [products, transactions, users]);

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <CardDescription>Add, view, and manage users for your application.</CardDescription>
        </CardHeader>
        <CardContent>
          <UserManagement initialUsers={users} groups={uniqueGroups} />
        </CardContent>
      </Card>
    </div>
  );
}
