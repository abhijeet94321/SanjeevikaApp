
'use server';
import { getUsers } from '@/lib/db';
import { ProfileView } from '@/components/profile-view';

export default async function RepProfilePage() {
  const users = await getUsers();
  return <ProfileView users={users} />;
}
