
'use server';

import { revalidatePath } from "next/cache";

export async function revalidateSalesPaths(isAdmin: boolean) {
  if (isAdmin) {
    revalidatePath('/admin/transactions');
    revalidatePath('/admin/dashboard');
    revalidatePath('/admin/inventory');
  } else {
    revalidatePath('/transactions');
    revalidatePath('/dashboard');
  }
}
