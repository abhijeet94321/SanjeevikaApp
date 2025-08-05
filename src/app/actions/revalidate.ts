
'use server';

import { revalidatePath } from 'next/cache';

/**
 * Revalidates cache for sales-related paths when data changes.
 * This ensures the UI reflects the latest database state.
 * @param isAdmin - Boolean indicating if the user is an admin to revalidate appropriate paths.
 */
export async function revalidateSalesPaths(isAdmin: boolean) {
  // Revalidate the base path for representative dashboard/sales
  revalidatePath('/dashboard');
  revalidatePath('/sales');
  revalidatePath('/transactions');
  
  // If the user is an admin, revalidate admin-specific pages too
  if (isAdmin) {
    revalidatePath('/admin/dashboard');
    revalidatePath('/admin/sales');
    revalidatePath('/admin/transactions');
    revalidatePath('/admin/inventory');
  }
}
