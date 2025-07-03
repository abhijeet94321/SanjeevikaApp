
import type { Product, Transaction } from './data';
import { db } from './firebase';
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc,
  Timestamp,
  runTransaction,
  query,
  orderBy
} from 'firebase/firestore';

const PRODUCTS_COLLECTION = 'products';
const TRANSACTIONS_COLLECTION = 'transactions';

// Product functions
export const getProducts = async (): Promise<Product[]> => {
  const productsCol = collection(db, PRODUCTS_COLLECTION);
  const productSnapshot = await getDocs(query(productsCol, orderBy('name', 'asc')));
  const productList = productSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
  return productList;
};

export const addProduct = async (productData: Omit<Product, 'id'>): Promise<Product> => {
  const productsCol = collection(db, PRODUCTS_COLLECTION);
  const dataToAdd = {
    ...productData,
    stockReceived: productData.stockReceived ?? productData.stock,
  };
  const docRef = await addDoc(productsCol, dataToAdd);
  return { id: docRef.id, ...dataToAdd };
};

export const updateProduct = async (product: Product): Promise<Product> => {
  const productDoc = doc(db, PRODUCTS_COLLECTION, product.id);
  const { id, ...productData } = product;
  await updateDoc(productDoc, productData);
  return product;
};

export const deleteProduct = async (productId: string): Promise<void> => {
  const productDoc = doc(db, PRODUCTS_COLLECTION, productId);
  await deleteDoc(productDoc);
};

// Transaction functions
export const getTransactions = async (): Promise<Transaction[]> => {
  const transactionsCol = collection(db, TRANSACTIONS_COLLECTION);
  const transactionSnapshot = await getDocs(query(transactionsCol, orderBy('date', 'desc')));
  const transactionList = transactionSnapshot.docs.map(doc => {
      const data = doc.data();
      return { 
          id: doc.id, 
          ...data,
          date: (data.date as Timestamp).toDate().toISOString()
      } as Transaction
  });
  return transactionList;
};

export const addTransaction = async (transactionData: Omit<Transaction, 'id'>): Promise<Transaction> => {
  const newTransactionRef = doc(collection(db, TRANSACTIONS_COLLECTION));
  
  const finalTransactionData = {
    ...transactionData,
    date: transactionData.date ? Timestamp.fromDate(new Date(transactionData.date)) : Timestamp.now(),
  };

  await runTransaction(db, async (transaction) => {
    const productUpdates: { ref: any, newStock: number }[] = [];
    
    // 1. All READS must happen before any writes
    for (const item of transactionData.items) {
      const productRef = doc(db, PRODUCTS_COLLECTION, item.productId);
      const productDoc = await transaction.get(productRef);
      
      if (!productDoc.exists()) {
        throw new Error(`Product with ID ${item.productId} does not exist!`);
      }
      
      const currentStock = productDoc.data().stock;
      const newStock = currentStock - item.quantity;
      
      if (newStock < 0) {
        throw new Error(`Not enough stock for ${item.name}. Available: ${currentStock}, Requested: ${item.quantity}`);
      }
      
      productUpdates.push({ ref: productRef, newStock });
    }

    // 2. All WRITES can happen now
    for (const update of productUpdates) {
      transaction.update(update.ref, { stock: update.newStock });
    }
    
    // 3. Write the new transaction record
    transaction.set(newTransactionRef, finalTransactionData);
  });
  
  return { 
    id: newTransactionRef.id,
    ...transactionData,
    date: (finalTransactionData.date as Timestamp).toDate().toISOString()
  };
};
