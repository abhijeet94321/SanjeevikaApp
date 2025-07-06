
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
import { Button } from "@/components/ui/button";
import { PlusCircle, Download, Edit } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addUser, updateUser } from "@/lib/db";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "./ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Switch } from "./ui/switch";

export function UserManagement({ initialUsers, onDataChange, groups }: { initialUsers: User[], onDataChange: () => Promise<void>, groups: string[] }) {
  const [users, setUsers] = React.useState<User[]>(initialUsers);
  const [isFormOpen, setFormOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<User | null>(null);
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  React.useEffect(() => {
    setUsers(initialUsers);
  }, [initialUsers]);

  const handleOpenForm = (user: User | null) => {
    setEditingUser(user);
    setFormOpen(true);
  };
  
  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingUser(null);
  }

  const handleSaveUser = async (formData: any) => {
    setIsSubmitting(true);
    try {
      if (editingUser) {
        // Edit existing user
        const dataToUpdate: Partial<User> = {
          name: formData.name,
          role: formData.role,
          group: formData.group,
        };
        if (formData.password) {
          dataToUpdate.password = formData.password;
        }
        if (editingUser.role !== formData.role) {
          dataToUpdate.activeSessionId = null; // Force re-login
        }
        await updateUser(editingUser.id, dataToUpdate);
        toast({ title: "User Updated", description: `${formData.name}'s details have been updated.` });
      } else {
        // Add new user
        await addUser(formData);
        toast({ title: "User Added", description: `${formData.name} has been successfully added.` });
      }
      await onDataChange();
      handleCloseForm();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Could not save the user.", variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleUserStatus = async (userToUpdate: User) => {
    setIsSubmitting(true);
    try {
        const newStatus = !(userToUpdate.isActive ?? true);
        await updateUser(userToUpdate.id, { isActive: newStatus, activeSessionId: null });
        toast({
            title: "User Status Updated",
            description: `${userToUpdate.name}'s status has been set to ${newStatus ? 'active' : 'inactive'}.`
        });
        await onDataChange();
    } catch (error) {
        console.error("Failed to update user status:", error);
        toast({ title: "Error", description: "Could not update the user's status.", variant: 'destructive' });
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
          escapeCsvField(u.isActive ?? true),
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
            <Button size="sm" onClick={() => handleOpenForm(null)}>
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
                <TableCell><Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>{user.role}</Badge></TableCell>
                <TableCell>{user.group || 'N/A'}</TableCell>
                <TableCell>
                  <div className="flex items-center justify-start gap-2">
                    <Switch
                      id={`status-${user.id}`}
                      checked={user.isActive ?? true}
                      onCheckedChange={() => handleToggleUserStatus(user)}
                      disabled={isSubmitting || user.id === currentUser?.id || user.email === 'admin@sanjeevika.com'}
                      aria-label={`Toggle status for ${user.name}`}
                    />
                    <Label htmlFor={`status-${user.id}`} className="text-sm font-normal cursor-pointer">
                      {user.isActive ?? true ? 'Active' : 'Inactive'}
                    </Label>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                    <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleOpenForm(user)}
                        disabled={isSubmitting || user.email === 'admin@sanjeevika.com'}
                    >
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                    </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
       <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
            <UserForm 
                key={editingUser?.id || 'new-user'}
                user={editingUser}
                onSave={handleSaveUser}
                onClose={handleCloseForm}
                isSubmitting={isSubmitting}
                users={users}
                groups={groups}
            />
        </Dialog>
    </div>
  );
}

function UserForm({ user, onSave, onClose, isSubmitting, users, groups }: { user: User | null, onSave: (data: any) => void, onClose: () => void, isSubmitting: boolean, users: User[], groups: string[] }) {
    const [name, setName] = React.useState(user?.name || '');
    const [email, setEmail] = React.useState(user?.email || '');
    const [password, setPassword] = React.useState('');
    const [role, setRole] = React.useState<'admin' | 'representative'>(user?.role || 'representative');
    const [group, setGroup] = React.useState(user?.group || '');
    const [error, setError] = React.useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!user && users.some(u => u.email === email)) {
            setError('A user with this email already exists.');
            return;
        }
        if (role === 'representative' && !group) {
            setError('A group is required for representatives.');
            return;
        }
        const formData = { name, email, password, role, group: role === 'admin' ? '' : group };
        onSave(formData);
    };

    return (
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{user ? 'Edit User' : 'Add New User'}</DialogTitle>
                <DialogDescription>
                  {user ? "Update the user's details." : "Fill in the details to create a new user account."}
                </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 py-4">
                <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input id="name" value={name} onChange={e => setName(e.target.value)} required disabled={isSubmitting} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required disabled={isSubmitting || !!user} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="password">{user ? 'New Password (leave blank to keep current)' : 'Password'}</Label>
                    <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required={!user} disabled={isSubmitting} />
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
                        {isSubmitting ? 'Saving...' : 'Save Changes'}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    );
}
