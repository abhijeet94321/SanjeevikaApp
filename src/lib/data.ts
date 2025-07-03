export type Product = {
  id: string;
  name: string;
  group: 'North Zone' | 'South Zone' | 'East Zone' | 'West Zone';
  stock: number;
  price: number;
};

export type Transaction = {
  id: string;
  date: string;
  items: { productId: string; name: string; quantity: number; price: number }[];
  total: number;
  paymentMethod: 'Cash' | 'Online';
  buyerName?: string;
  rep: string;
  group: string;
};

export const products: Product[] = [
  { id: 'P001', name: 'Ashwagandha Tablets', group: 'North Zone', stock: 150, price: 15.99 },
  { id: 'P002', name: 'Triphala Powder', group: 'North Zone', stock: 45, price: 12.50 },
  { id: 'P003', name: 'Brahmi Oil', group: 'North Zone', stock: 8, price: 22.00 },
  { id: 'P004', name: 'Turmeric Capsules', group: 'South Zone', stock: 200, price: 18.00 },
  { id: 'P005', name: 'Neem Face Wash', group: 'South Zone', stock: 75, price: 9.99 },
  { id: 'P006', name: 'Chyawanprash', group: 'East Zone', stock: 90, price: 25.50 },
  { id: 'P007', name: 'Amla Juice', group: 'East Zone', stock: 25, price: 14.00 },
  { id: 'P008', name: 'Herbal Tea', group: 'West Zone', stock: 300, price: 7.50 },
  { id: 'P009', name: 'Shilajit Resin', group: 'West Zone', stock: 5, price: 45.00 },
  { id: 'P010', name: 'Moringa Leaf Powder', group: 'South Zone', stock: 60, price: 16.75 },
];

export const transactions: Transaction[] = [
    { 
        id: 'T001', 
        date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        items: [{ productId: 'P001', name: 'Ashwagandha Tablets', quantity: 2, price: 15.99 }],
        total: 31.98,
        paymentMethod: 'Online',
        buyerName: 'John Doe',
        rep: 'Sales Rep',
        group: 'North Zone'
    },
    { 
        id: 'T002', 
        date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        items: [{ productId: 'P001', name: 'Ashwagandha Tablets', quantity: 1, price: 12.50 }, { productId: 'P002', name: 'Triphala Powder', quantity: 1, price: 22.00 }],
        total: 34.50,
        paymentMethod: 'Cash',
        rep: 'Sales Rep',
        group: 'North Zone'
    },
    { 
        id: 'T003', 
        date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        items: [{ productId: 'P004', name: 'Turmeric Capsules', quantity: 5, price: 18.00 }],
        total: 90.00,
        paymentMethod: 'Online',
        buyerName: 'Jane Smith',
        rep: 'Admin User',
        group: 'South Zone'
    },
];
