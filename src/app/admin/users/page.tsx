
'use server';
import { getUsers, getProducts, getTransactions } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserManagement } from "@/components/user-management";
import { revalidatePath } from "next/cache";

export default async function UsersPage() {
  
  const [users, products, transactions] = await Promise.all([
      getUsers(),
      getProducts(),
      getTransactions(),
  ]);

  const productGroups = products.map(p => p.group);
  const transactionGroups = transactions.map(t => t.group);
  const userGroups = users.filter(u => u.role === 'representative' && u.group).map(u => u.group as string);

  const uniqueGroups = [...new Set([...productGroups, ...transactionGroups, ...userGroups])].sort();

  async function handleDataChange() {
    'use server';
    revalidatePath('/admin/users');
  }

  return (
    <div className="space-y-4 py-4">
      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <CardDescription>Add, view, and manage users for your application.</CardDescription>
        </CardHeader>
        <CardContent>
          <UserManagement initialUsers={users} onDataChange={handleDataChange} groups={uniqueGroups} />
        </CardContent>
      </Card>
    </div>
  );
}
