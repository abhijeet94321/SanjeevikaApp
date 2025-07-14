

import type { Product, Transaction, User } from './data';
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
  onSnapshot,
  where,
  limit,
  getDoc
} from 'firebase/firestore';

const PRODUCTS_COLLECTION = 'products';
const TRANSACTIONS_COLLECTION = 'transactions';
const USERS_COLLECTION = 'users';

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

export const deleteTransaction = async (transactionId: string): Promise<void> => {
    await runTransaction(db, async (firestoreTransaction) => {
        const transactionRef = doc(db, TRANSACTIONS_COLLECTION, transactionId);
        const transactionDoc = await firestoreTransaction.get(transactionRef);

        if (!transactionDoc.exists()) {
            throw new Error("Transaction not found.");
        }

        const transactionData = transactionDoc.data() as Omit<Transaction, 'id' | 'date'> & { date: Timestamp };

        // Restore stock for each item in the transaction
        for (const item of transactionData.items) {
            const productRef = doc(db, PRODUCTS_COLLECTION, item.productId);
            const productDoc = await firestoreTransaction.get(productRef);
            if (productDoc.exists()) {
                const currentStock = productDoc.data().stock;
                firestoreTransaction.update(productRef, { stock: currentStock + item.quantity });
            }
        }

        // Delete the transaction document
        firestoreTransaction.delete(transactionRef);
    });
};

export const deleteMultipleTransactions = async (transactionIds: string[]): Promise<void> => {
    if (transactionIds.length === 0) return;

    await runTransaction(db, async (firestoreTransaction) => {
        const productStockUpdates = new Map<string, number>();
        const transactionDocRefs = transactionIds.map(id => doc(db, TRANSACTIONS_COLLECTION, id));
        
        const transactionDocs: any[] = [];
        for (const ref of transactionDocRefs) {
            transactionDocs.push(await firestoreTransaction.get(ref));
        }
        
        const validTransactionDocs = transactionDocs.filter(transactionDoc => transactionDoc.exists());
        if (validTransactionDocs.length === 0) return;

        for (const transactionDoc of validTransactionDocs) {
            const transactionData = transactionDoc.data() as Omit<Transaction, 'id' | 'date'> & { date: Timestamp };
            for (const item of transactionData.items) {
                const currentUpdate = productStockUpdates.get(item.productId) || 0;
                productStockUpdates.set(item.productId, currentUpdate + item.quantity);
            }
        }

        const productIds = Array.from(productStockUpdates.keys());
        if (productIds.length > 0) {
            const productRefs = productIds.map(id => doc(db, PRODUCTS_COLLECTION, id));
            
            const productDocs: any[] = [];
            for (const ref of productRefs) {
                productDocs.push(await firestoreTransaction.get(ref));
            }
            
            const productDataMap = new Map(productDocs.filter(d => d.exists()).map(d => [d.id, d.data()]));

            for (const [productId, quantityToRestore] of productStockUpdates.entries()) {
                const productRef = doc(db, PRODUCTS_COLLECTION, productId);
                const currentData = productDataMap.get(productId);
                if (currentData) {
                    const currentStock = currentData.stock;
                    firestoreTransaction.update(productRef, { stock: currentStock + quantityToRestore });
                }
            }
        }

        for (const transactionDoc of validTransactionDocs) {
            firestoreTransaction.delete(transactionDoc.ref);
        }
    });
};


// User functions
export const getUsers = async (): Promise<User[]> => {
  const usersCol = collection(db, USERS_COLLECTION);
  const userSnapshot = await getDocs(query(usersCol, orderBy('name', 'asc')));
  // Note: We deliberately don't return passwords to the client here.
  const userList = userSnapshot.docs.map(doc => {
    const { password, ...userData } = doc.data();
    return { id: doc.id, ...userData } as User;
  });
  return userList;
};

export const getUserByEmail = async (email: string): Promise<User | null> => {
    const usersCol = collection(db, USERS_COLLECTION);
    const q = query(usersCol, where("email", "==", email), limit(1));
    const userSnapshot = await getDocs(q);

    if (userSnapshot.empty) {
        return null;
    }
    const userDoc = userSnapshot.docs[0];
    return { id: userDoc.id, ...userDoc.data() } as User;
};

export const getUserById = async (userId: string): Promise<User | null> => {
    const userDocRef = doc(db, USERS_COLLECTION, userId);
    const userDocSnap = await getDoc(userDocRef);

    if (!userDocSnap.exists()) {
        return null;
    }
    return { id: userDocSnap.id, ...userDocSnap.data() } as User;
};

export const updateUserSession = async (userId: string, sessionId: string | null): Promise<void> => {
  const userDoc = doc(db, USERS_COLLECTION, userId);
  await updateDoc(userDoc, { activeSessionId: sessionId });
};

export const addUser = async (userData: Omit<User, 'id'>): Promise<User> => {
    if (!userData.email || !userData.password) {
        throw new Error("Email and password are required.");
    }
    const existingUser = await getUserByEmail(userData.email);
    if (existingUser) {
        throw new Error("A user with this email already exists.");
    }
    const usersCol = collection(db, USERS_COLLECTION);
    const dataToAdd = { ...userData, isActive: true };
    const docRef = await addDoc(usersCol, dataToAdd);
    const { password, ...newUser } = dataToAdd;
    return { id: docRef.id, ...newUser };
};

export const updateUser = async (userId: string, data: Partial<Omit<User, 'id'>>): Promise<void> => {
    const userDoc = doc(db, USERS_COLLECTION, userId);
    await updateDoc(userDoc, data);
};

export const deleteUser = async (userId: string): Promise<void> => {
    const userDoc = doc(db, USERS_COLLECTION, userId);
    await deleteDoc(userDoc);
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
    // You could add a toast notification here to inform the user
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
    // You could add a toast notification here to inform the user
  });
  return unsubscribe;
};
