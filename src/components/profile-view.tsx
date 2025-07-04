
'use client';

import { useAuth } from '@/hooks/use-auth';
import type { User } from '@/lib/data';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

export function ProfileView({ users }: { users: User[] }) {
  const { user, loading } = useAuth();

  const getInitials = (name: string = '') => {
    const names = name.split(' ');
    if (names.length > 1 && names[0] && names[names.length - 1]) {
      return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };
  
  if (loading || !user) {
    return (
      <div className="flex h-[calc(100vh-10rem)] w-full items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  const coGroupMembers = user.group
    ? users.filter(u => u.group === user.group && u.id !== user.id && u.role === 'representative')
    : [];

  return (
    <div className="space-y-6 py-4">
      <Card>
        <CardHeader>
          <CardTitle>Your Profile</CardTitle>
          <CardDescription>Your personal and group information.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarFallback className="text-2xl">{getInitials(user.name)}</AvatarFallback>
            </Avatar>
            <div>
              <p className="text-xl font-semibold">{user.name}</p>
              <p className="text-muted-foreground">{user.email}</p>
              <div className='flex gap-2 mt-1'>
                <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>{user.role}</Badge>
                {user.group && <Badge variant="outline">Group: {user.group}</Badge>}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {user.role === 'representative' && user.group && (
        <Card>
          <CardHeader>
            <CardTitle>Group Members</CardTitle>
            <CardDescription>Other representatives in {user.group}.</CardDescription>
          </CardHeader>
          <CardContent>
            {coGroupMembers.length > 0 ? (
                <div className="space-y-4">
                {coGroupMembers.map(member => (
                    <div key={member.id} className="flex items-center gap-4">
                    <Avatar>
                        <AvatarFallback>{getInitials(member.name)}</AvatarFallback>
                    </Avatar>
                    <div>
                        <p className="font-medium">{member.name}</p>
                        <p className="text-sm text-muted-foreground">{member.email}</p>
                    </div>
                    </div>
                ))}
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">You are the only member in this group.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
