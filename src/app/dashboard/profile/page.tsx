
'use client';
import { useData } from '@/components/auth-provider';
import { ProfileView } from '@/components/profile-view';

export default function RepProfilePage() {
  const { users } = useData();
  return <ProfileView users={users} />;
}
