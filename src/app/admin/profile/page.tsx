
'use client';
import { useData } from '@/components/auth-provider';
import { ProfileView } from '@/components/profile-view';

export default function AdminProfilePage() {
  const { users } = useData();
  return <ProfileView users={users} />;
}
