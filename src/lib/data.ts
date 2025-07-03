export type Product = {
  id: string;
  name: string;
  group: 'North Zone' | 'South Zone' | 'East Zone' | 'West Zone';
  stock: number; // Current available stock
  stockReceived: number; // Total stock ever received
  price: number;
};

export type Transaction = {
  id: string;
  date: string; // ISO string format
  items: { productId: string; name: string; quantity: number; price: number }[];
  total: number;
  paymentMethod: 'Cash' | 'Online';
  buyerName?: string;
  rep: string;
  group: string;
};

// This data is no longer used as the primary source.
// It is now fetched from Firebase Firestore.
// You can add products and create transactions via the app's UI.
export const products: Product[] = [];

export const transactions: Transaction[] = [];
