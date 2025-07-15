
export type Batch = {
  id: string;
  quantity: number;
  price: number;
  expiryDate: string; // ISO string format
  receivedDate: string; // ISO string format
};

export type Product = {
  id: string;
  name:string;
  group: string;
  batches: Batch[];
  // Aggregate fields for easier display, calculated from batches
  stock: number; 
};

export type Transaction = {
  id: string;
  date: string; // ISO string format
  items: { 
    productId: string; 
    name: string; 
    quantity: number; 
    price: number;
    batchId?: string; // Track which batch was sold from
  }[];
  total: number;
  paymentMethod: 'Cash' | 'Online' | 'Pending';
  buyerName: string;
  rep: string;
  group: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  password?: string; // Password should not be stored on the client
  role: 'admin' | 'representative';
  group?: string;
  activeSessionId?: string | null;
  isActive?: boolean;
};


// This data is no longer used as the primary source.
// It is now fetched from Firebase Firestore.
// You can add products and create transactions via the app's UI.
export const products: Product[] = [];

export const transactions: Transaction[] = [];
