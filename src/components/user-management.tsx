
"use client";

import * as React from "react";
import type { User } from "@/lib/data";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button, buttonVariants } from "@/components/ui/button";
import { PlusCircle, Trash2, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addUser, deleteUser } from "@/lib/db";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "./ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

export function UserManagement({ initialUsers, onDataChange, groups }: { initialUsers: User[], onDataChange: () => Promise<void>, groups: string[] }) {
  const [users, setUsers] = React.useState<User[]>(initialUsers);
  const [isFormOpen, setFormOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [userToDelete, setUserToDelete] = React.useState<User | null>(null);
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  React.useEffect(() => {
    setUsers(initialUsers);
  }, [initialUsers]);

  const handleAddUser = async (userData: Omit<User, 'id'>) => {
    setIsSubmitting(true);
    try {
      await addUser(userData);
      toast({ title: "User Added", description: `${userData.name} has been successfully added.` });
      await onDataChange();
      setFormOpen(false);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Could not add the user.", variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setIsSubmitting(true);
    try {
      await deleteUser(userToDelete.id);
      toast({ title: "User Deleted", description: "The user has been removed.", variant: 'destructive' });
      await onDataChange();
      setUserToDelete(null);
    } catch (error) {
      toast({ title: "Error", description: "Could not delete the user.", variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExport = () => {
    if (users.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No Data to Export',
        description: 'There are no users to export.',
      });
      return;
    }

    const escapeCsvField = (field: any): string => {
      if (field === null || field === undefined) {
        return '';
      }
      const stringField = String(field);
      if (stringField.search(/("|,|\n)/g) >= 0) {
        return `"${stringField.replace(/"/g, '""')}"`;
      }
      return stringField;
    };

    const headers = ['id', 'name', 'email', 'role', 'group'];
    const csvRows = [
      headers.join(','),
      ...users.map(u => 
        [
          escapeCsvField(u.id),
          escapeCsvField(u.name),
          escapeCsvField(u.email),
          escapeCsvField(u.role),
          escapeCsvField(u.group || 'N/A'),
        ].join(',')
      )
    ];

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'sanjeevika-users.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: 'Export Successful',
      description: `${users.length} users have been exported to CSV.`,
    });
  };

  return (
    <div className="space-y-4">
        <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" />
              Export Users
            </Button>
             <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
                <DialogTrigger asChild>
                    <Button size="sm">
                        <PlusCircle className="h-4 w-4 mr-2" /> Add User
                    </Button>
                </DialogTrigger>
                <UserForm 
                    onSubmit={handleAddUser}
                    onClose={() => setFormOpen(false)}
                    isSubmitting={isSubmitting}
                    users={users}
                    groups={groups}
                />
            </Dialog>
        </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Group</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell><Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>{user.role}</Badge></TableCell>
                <TableCell>{user.group || 'N/A'}</TableCell>
                <TableCell className="text-right">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => setUserToDelete(user)}
                    disabled={user.id === currentUser?.id || user.email === 'admin@sanjeevika.com'}
                    aria-label="Delete user"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

       <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the user account for <span className="font-bold">{userToDelete?.name}</span>.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
                <AlertDialogAction 
                    onClick={handleDeleteUser} 
                    disabled={isSubmitting} 
                    className={buttonVariants({ variant: "destructive" })}
                >
                    {isSubmitting ? 'Deleting...' : 'Delete'}
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </div>
  );
}

function UserForm({ onSubmit, onClose, isSubmitting, users, groups }: { onSubmit: (data: any) => void, onClose: () => void, isSubmitting: boolean, users: User[], groups: string[] }) {
    const [name, setName] = React.useState('');
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [role, setRole] = React.useState<'admin' | 'representative'>('representative');
    const [group, setGroup] = React.useState('');
    const [error, setError] = React.useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (users.some(u => u.email === email)) {
            setError('A user with this email already exists.');
            return;
        }
        if (role === 'representative' && !group) {
            setError('A group is required for representatives.');
            return;
        }
        onSubmit({ name, email, password, role, group: role === 'admin' ? '' : group });
    };

    return (
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Add New User</DialogTitle>
                <DialogDescription>
                    Fill in the details to create a new user account.
                </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 py-4">
                <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input id="name" value={name} onChange={e => setName(e.target.value)} required disabled={isSubmitting} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required disabled={isSubmitting} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required disabled={isSubmitting} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="role">Role</Label>
                        <Select value={role} onValueChange={(v) => setRole(v as any)} required disabled={isSubmitting}>
                            <SelectTrigger id="role">
                                <SelectValue placeholder="Select a role" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="representative">Representative</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="group">Group</Label>
                        <Select value={group} onValueChange={setGroup} disabled={isSubmitting || role === 'admin'} required={role === 'representative'}>
                            <SelectTrigger id="group" disabled={isSubmitting || role === 'admin'}>
                                <SelectValue placeholder="Select a group" />
                            </SelectTrigger>
                            <SelectContent>
                                {groups.map(g => (
                                    <SelectItem key={g} value={g}>{g}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <DialogFooter>
                    <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? 'Adding...' : 'Add User'}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    );
}
