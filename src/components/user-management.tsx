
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
import { PlusCircle, Download, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { addUser, updateUser, deleteUser } from "@/lib/db";
import { useAuth } from "@/hooks/use-auth";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Switch } from "./ui/switch";

export function UserManagement({ initialUsers, groups }: { initialUsers: User[], groups: string[] }) {
  const [users, setUsers] = React.useState<User[]>(initialUsers);
  const [isFormOpen, setFormOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [userToDelete, setUserToDelete] = React.useState<User | null>(null);
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  React.useEffect(() => {
    setUsers(initialUsers);
  }, [initialUsers]);

  const handleOpenAddForm = () => {
    setFormOpen(true);
  };
  
  const handleCloseForm = () => {
    setFormOpen(false);
  }

  const handleAddUser = async (formData: any) => {
    setIsSubmitting(true);
    try {
      await addUser(formData);
      toast({ title: "User Added", description: `${formData.name} has been successfully added.` });
      handleCloseForm();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Could not save the user.", variant: 'destructive' });
      // Re-throw to allow the form to handle the error state
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUserUpdate = async (userId: string, data: Partial<User>, successMessage: string) => {
    setIsSubmitting(true);
    try {
      await updateUser(userId, data);
      toast({ title: "User Updated", description: successMessage });
    } catch (error) {
      console.error(error);
      toast({ title: "Error", description: "The update failed. Please try again.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleRoleChange = async (user: User, newRole: User['role']) => {
    if (user.role === newRole) return;
    const data: Partial<User> = { role: newRole, activeSessionId: null };
    if (newRole === 'admin') {
      data.group = '';
    }
    await handleUserUpdate(user.id, data, `${user.name}'s role has been changed to ${newRole}.`);
  };
  
  const handleGroupChange = async (user: User, newGroup: string) => {
    const groupToSet = newGroup === '_none_' ? '' : newGroup;
    if ((user.group || '') === groupToSet || user.role === 'admin') return;
    await handleUserUpdate(user.id, { group: groupToSet, activeSessionId: null }, `${user.name}'s group has been changed.`);
  };

  const handleToggleUserStatus = async (userToUpdate: User) => {
    const newStatus = !(userToUpdate.isActive ?? true);
    await handleUserUpdate(userToUpdate.id, { isActive: newStatus, activeSessionId: null }, `${userToUpdate.name}'s status has been set to ${newStatus ? 'active' : 'inactive'}.`);
  };
  
  const handleDeleteConfirmed = async () => {
    if (!userToDelete) return;
    setIsSubmitting(true);
    try {
      await deleteUser(userToDelete.id);
      toast({ title: "User Deleted", description: `${userToDelete.name} has been removed.`, variant: 'destructive' });
      setUserToDelete(null);
    } catch (error) {
      console.error("Failed to delete user:", error);
      toast({ title: "Error", description: "Could not delete the user.", variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const escapeCsvField = (field: any): string => {
    if (field === null || field === undefined) {
        return '';
    }
    const stringField = String(field);
    if (stringField.search(/("|,|\\n)/g) >= 0) {
        return `"${stringField.replace(/"/g, '""')}"`;
    }
    return stringField;
  };
  
  const handleExport = () => {
    if (users.length === 0) {
      toast({ variant: 'destructive', title: 'No Data to Export', description: 'There are no users to export.' });
      return;
    }
    const headers = ['id', 'name', 'email', 'role', 'group', 'isActive'];
    const csvRows = [
      headers.join(','),
      ...users.map(u => 
        [
          escapeCsvField(u.id), 
          escapeCsvField(u.name), 
          escapeCsvField(u.email), 
          escapeCsvField(u.role), 
          escapeCsvField(u.group || 'N/A'), 
          escapeCsvField(u.isActive ?? true)
        ].join(',')
      )
    ];
    const csvContent = csvRows.join('\\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'sanjeevika-users.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: `${users.length} users have been exported to CSV.` });
  };

  return (
    <div className="space-y-4">
        <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" />
              Export Users
            </Button>
            <Button size="sm" onClick={handleOpenAddForm}>
                <PlusCircle className="h-4 w-4 mr-2" /> Add User
            </Button>
        </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  <Select 
                    value={user.role} 
                    onValueChange={(newRole) => handleRoleChange(user, newRole as User['role'])}
                    disabled={isSubmitting || user.id === currentUser?.id || user.email === 'admin@sanjeevika.com'}
                  >
                    <SelectTrigger className="w-[150px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="representative">Representative</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Select
                    value={user.group || '_none_'}
                    onValueChange={(newGroup) => handleGroupChange(user, newGroup)}
                    disabled={isSubmitting || user.role === 'admin'}
                  >
                    <SelectTrigger className="w-[150px]">
                      <SelectValue placeholder="N/A" />
                    </SelectTrigger>
                    <SelectContent>
                       <SelectItem value="_none_">
                          None
                        </SelectItem>
                      {groups.map(g => (
                        <SelectItem key={g} value={g}>{g}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-start gap-2">
                    <Switch
                      id={`status-${user.id}`}
                      checked={user.isActive ?? true}
                      onCheckedChange={() => handleToggleUserStatus(user)}
                      disabled={isSubmitting || user.id === currentUser?.id || user.email === 'admin@sanjeevika.com'}
                      aria-label={`Toggle status for ${user.name}`}
                    />
                  </div>
                </TableCell>
                <TableCell className="text-right">
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => setUserToDelete(user)}
                        disabled={isSubmitting || user.id === currentUser?.id || user.email === 'admin@sanjeevika.com'}
                    >
                        <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
       <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
            <UserForm 
                key={'new-user'}
                onSave={handleAddUser}
                onClose={handleCloseForm}
                users={users}
                groups={groups}
            />
        </Dialog>
        <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This will permanently delete the user {userToDelete?.name}.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={handleDeleteConfirmed}
                        disabled={isSubmitting}
                        className={buttonVariants({ variant: "destructive" })}
                    >
                        {isSubmitting ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div> : 'Delete'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </div>
  );
}

function UserForm({ onSave, onClose, users, groups }: { onSave: (data: any) => Promise<any>, onClose: () => void, users: User[], groups: string[] }) {
    const [name, setName] = React.useState('');
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [role, setRole] = React.useState<'admin' | 'representative'>('representative');
    const [group, setGroup] = React.useState('');
    const [error, setError] = React.useState('');
    const [isSubmitting, setIsSubmitting] = React.useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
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
        
        setIsSubmitting(true);
        try {
            const formData = { name, email, password, role, group: role === 'admin' ? '' : group, isActive: true };
            await onSave(formData);
        } catch (e) {
            // Error is already toasted by the caller
        } finally {
            setIsSubmitting(false);
        }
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
                        {isSubmitting ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div> : 'Add User'}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    );
}
