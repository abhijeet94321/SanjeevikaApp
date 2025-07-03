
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
  orderBy,
  writeBatch,
  onSnapshot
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

export const deleteMultipleProducts = async (productIds: string[]): Promise<void> => {
    if (productIds.length === 0) return;
  
    const batchSize = 500;
    for (let i = 0; i < productIds.length; i += batchSize) {
        const chunk = productIds.slice(i, i + batchSize);
        const batch = writeBatch(db);
        chunk.forEach(id => {
            const productDoc = doc(db, PRODUCTS_COLLECTION, id);
            batch.delete(productDoc);
        });
        await batch.commit();
    }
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
  
  const transactionPayload: any = {
    ...transactionData,
    date: transactionData.date ? Timestamp.fromDate(new Date(transactionData.date)) : Timestamp.now(),
  };

  if (transactionData.buyerName) {
    transactionPayload.buyerName = transactionData.buyerName;
  } else {
    delete (transactionPayload as Partial<Transaction>).buyerName;
  }
  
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
    transaction.set(newTransactionRef, transactionPayload);
  });
  
  return { 
    id: newTransactionRef.id,
    ...transactionData,
    date: (transactionPayload.date as Timestamp).toDate().toISOString()
  };
};

export const deleteMultipleTransactions = async (transactionIds: string[]): Promise<void> => {
    if (transactionIds.length === 0) return;

    await runTransaction(db, async (firestoreTransaction) => {
        const productStockUpdates = new Map<string, number>();
        const transactionDocRefs = transactionIds.map(id => doc(db, TRANSACTIONS_COLLECTION, id));

        const transactionDocs = await Promise.all(transactionDocRefs.map(ref => firestoreTransaction.get(ref)));
        const validTransactionDocs = transactionDocs.filter(doc => doc.exists());
        if (validTransactionDocs.length === 0) return;

        for (const doc of validTransactionDocs) {
            const transactionData = doc.data() as Omit<Transaction, 'id' | 'date'> & { date: Timestamp };
            for (const item of transactionData.items) {
                const currentUpdate = productStockUpdates.get(item.productId) || 0;
                productStockUpdates.set(item.productId, currentUpdate + item.quantity);
            }
        }

        const productIds = Array.from(productStockUpdates.keys());
        if (productIds.length > 0) {
            const productRefs = productIds.map(id => doc(db, PRODUCTS_COLLECTION, id));
            const productDocs = await Promise.all(productRefs.map(ref => firestoreTransaction.get(ref)));
            const productDataMap = new Map(productDocs.map(doc => [doc.id, doc.data()]));

            for (const [productId, quantityToRestore] of productStockUpdates.entries()) {
                const productRef = doc(db, PRODUCTS_COLLECTION, productId);
                const currentData = productDataMap.get(productId);
                if (currentData) {
                    const currentStock = currentData.stock;
                    firestoreTransaction.update(productRef, { stock: currentStock + quantityToRestore });
                }
            }
        }

        for (const doc of validTransactionDocs) {
            firestoreTransaction.delete(doc.ref);
        }
    });
};

// Real-time listener functions
export const listenToProducts = (callback: (products: Product[]) => void) => {
  const productsCol = collection(db, PRODUCTS_COLLECTION);
  const q = query(productsCol, orderBy('name', 'asc'));
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const productList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
    callback(productList);
  }, (error) => {
    console.error("Error listening to products:", error);
  });
  return unsubscribe;
};

export const listenToTransactions = (callback: (transactions: Transaction[]) => void) => {
  const transactionsCol = collection(db, TRANSACTIONS_COLLECTION);
  const q = query(transactionsCol, orderBy('date', 'desc'));
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const transactionList = snapshot.docs.map(doc => {
        const data = doc.data();
        return { 
            id: doc.id, 
            ...data,
            date: (data.date as Timestamp).toDate().toISOString()
        } as Transaction
    });
    callback(transactionList);
  }, (error) => {
    console.error("Error listening to transactions:", error);
  });
  return unsubscribe;
};
