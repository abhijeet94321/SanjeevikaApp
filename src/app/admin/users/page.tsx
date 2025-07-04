
'use server';
import { getUsers } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserManagement } from "@/components/user-management";
import { revalidatePath } from "next/cache";

export default async function UsersPage() {
  
  const users = await getUsers();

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
          <UserManagement initialUsers={users} onDataChange={handleDataChange} />
        </CardContent>
      </Card>
    </div>
  );
}
