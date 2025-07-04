
'use server';
import { getUsers } from '@/lib/db';
import { ProfileView } from '@/components/profile-view';

export default async function AdminProfilePage() {
  const users = await getUsers();
  return <ProfileView users={users} />;
}
