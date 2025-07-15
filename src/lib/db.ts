
import type { Product, Transaction, User, Batch } from './data';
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
  limit as firestoreLimit,
  getDoc,
  setDoc,
  QueryConstraint
} from 'firebase/firestore';

const PRODUCTS_COLLECTION = 'products';
const TRANSACTIONS_COLLECTION = 'transactions';
const USERS_COLLECTION = 'users';

const calculateStockFromBatches = (batches: Batch[]): number => {
    return batches.reduce((total, batch) => total + batch.quantity, 0);
};

// Product functions
export const getProducts = async (): Promise<Product[]> => {
  const productsCol = collection(db, PRODUCTS_COLLECTION);
  const productSnapshot = await getDocs(query(productsCol, orderBy('name', 'asc')));
  const productList = productSnapshot.docs.map(doc => {
      const data = doc.data();
      const batches = data.batches || [];
      return { 
          id: doc.id, 
          ...data,
          batches,
          stock: calculateStockFromBatches(batches)
      } as Product
  });
  return productList;
};

export const getProductsByGroup = async (group: string): Promise<Product[]> => {
  const productsCol = collection(db, PRODUCTS_COLLECTION);
  const q = query(productsCol, where('group', '==', group), orderBy('name', 'asc'));
  const productSnapshot = await getDocs(q);
  const productList = productSnapshot.docs.map(doc => {
      const data = doc.data();
      const batches = data.batches || [];
      return { 
          id: doc.id, 
          ...data,
          batches,
          stock: calculateStockFromBatches(batches)
      } as Product
  });
  return productList;
}

export const addProduct = async (productData: Omit<Product, 'stock'>): Promise<Product> => {
  const productDocRef = doc(db, PRODUCTS_COLLECTION, productData.id);

  const docSnap = await getDoc(productDocRef);
  if (docSnap.exists()) {
    throw new Error(`Product with ID ${productData.id} already exists.`);
  }

  const dataToAdd = {
    name: productData.name,
    group: productData.group,
    batches: productData.batches || [],
  };
  await setDoc(productDocRef, dataToAdd);
  return { 
      ...productData,
      stock: calculateStockFromBatches(dataToAdd.batches) 
  };
};

export const updateProduct = async (productId: string, data: Partial<Omit<Product, 'id' | 'stock'>>): Promise<void> => {
  const productDoc = doc(db, PRODUCTS_COLLECTION, productId);
  await updateDoc(productDoc, data);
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

export const bulkUpdateInventory = async (csvContent: string): Promise<{updatedProducts: number, updatedBatches: number}> => {
    const lines = csvContent.split('\n').filter(line => line.trim() !== '');
    if (lines.length <= 1) {
        throw new Error("CSV file is empty or contains only headers.");
    }
    const headers = lines[0].split(',').map(h => h.trim());
    const data = lines.slice(1).map(line => {
        // Handle potential commas within quoted fields
        const values = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g) || [];
        const rowData: {[key: string]: any} = {};
        headers.forEach((header, index) => {
            let value = values[index]?.trim() || '';
            if (value.startsWith('"') && value.endsWith('"')) {
                value = value.slice(1, -1).replace(/""/g, '"');
            }
            rowData[header] = value;
        });
        return rowData;
    });

    let updatedProducts = 0;
    let updatedBatches = 0;

    await runTransaction(db, async (transaction) => {
        const productsMap = new Map<string, { doc: any, isNew: boolean, data: { name: string, group: string, batches: Batch[] } }>();

        const productIdsFromCsv = [...new Set(data.map(row => row.productId).filter(id => id))];
        if (productIdsFromCsv.length === 0) {
            throw new Error("No valid product IDs found in the CSV data.");
        }

        // Phase 1: Read all necessary documents within the transaction
        const productRefs = productIdsFromCsv.map(id => doc(db, PRODUCTS_COLLECTION, id));
        const productDocs = await Promise.all(productRefs.map(ref => transaction.get(ref)));

        productDocs.forEach((docSnap, index) => {
            const id = productIdsFromCsv[index];
            if (docSnap.exists()) {
                const docData = docSnap.data();
                productsMap.set(id, {
                    doc: docSnap,
                    isNew: false,
                    data: {
                        name: docData.name,
                        group: docData.group,
                        batches: docData.batches || []
                    }
                });
            }
        });
        
        // Phase 2: Process data in memory
        for (const row of data) {
            const { productId, productName, group, price, batchId, quantity, expiryDate, receivedDate } = row;

            if (!productId || !productName || !group || !price || !batchId || !quantity || !expiryDate || !receivedDate) {
                console.warn("Skipping row with missing data:", row);
                continue;
            }
            
            let currentProductEntry;
            if (productsMap.has(productId)) {
                currentProductEntry = productsMap.get(productId)!;
            } else {
                 currentProductEntry = { 
                     doc: null, 
                     isNew: true, 
                     data: { name: productName, group, batches: [] } 
                 };
                 productsMap.set(productId, currentProductEntry);
                 updatedProducts++;
            }

            currentProductEntry.data.name = productName;
            currentProductEntry.data.group = group;

            const existingBatchIndex = currentProductEntry.data.batches.findIndex(b => b.id === batchId);
            const newBatchData = {
                id: batchId,
                price: parseFloat(price),
                quantity: parseInt(quantity, 10),
                expiryDate: new Date(expiryDate).toISOString(),
                receivedDate: new Date(receivedDate).toISOString()
            };

            if (existingBatchIndex !== -1) {
                // Update existing batch
                currentProductEntry.data.batches[existingBatchIndex] = newBatchData;
            } else {
                // Add new batch
                currentProductEntry.data.batches.push(newBatchData);
                updatedBatches++;
            }
        }
        
        // Phase 3: Commit all write operations
        for (const [id, { data }] of productsMap.entries()) {
             const productRef = doc(db, PRODUCTS_COLLECTION, id);
             transaction.set(productRef, data); // set will create or overwrite
        }
    });
    
    return { updatedProducts, updatedBatches };
};

// Transaction functions
export const getTransactions = async (options: { limit?: number } = {}): Promise<Transaction[]> => {
  const transactionsCol = collection(db, TRANSACTIONS_COLLECTION);
  
  const queryConstraints: QueryConstraint[] = [orderBy('date', 'desc')];
  if (options.limit) {
      queryConstraints.push(firestoreLimit(options.limit));
  }
  
  const transactionSnapshot = await getDocs(query(transactionsCol, ...queryConstraints));
  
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

export const getTransactionsByGroup = async (group: string, queryLimit?: number): Promise<Transaction[]> => {
    const transactionsCol = collection(db, TRANSACTIONS_COLLECTION);
    const queryConstraints: QueryConstraint[] = [
        where('group', '==', group),
        orderBy('date', 'desc')
    ];

    if (queryLimit) {
        queryConstraints.push(firestoreLimit(queryLimit));
    }

    const q = query(transactionsCol, ...queryConstraints);
    const transactionSnapshot = await getDocs(q);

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
  
  await runTransaction(db, async (transaction) => {
    // Only reduce stock if payment is not pending
    if (transactionData.paymentMethod !== 'Pending') {
        for (const item of transactionData.items) {
          if (!item.batchId) {
            throw new Error(`Transaction item ${item.name} is missing a batch ID.`);
          }
    
          const productRef = doc(db, PRODUCTS_COLLECTION, item.productId);
          const productDoc = await transaction.get(productRef);
          
          if (!productDoc.exists()) {
            throw new Error(`Product with ID ${item.productId} does not exist!`);
          }
          
          const productData = productDoc.data();
          const currentBatches: Batch[] = productData.batches || [];
          
          const batchIndex = currentBatches.findIndex(b => b.id === item.batchId);
    
          if (batchIndex === -1) {
              throw new Error(`Batch with ID ${item.batchId} not found for product ${item.name}.`);
          }
    
          const batchToUpdate = currentBatches[batchIndex];
    
          if (batchToUpdate.quantity < item.quantity) {
              throw new Error(`Not enough stock for ${item.name} in batch ${item.batchId}. Available: ${batchToUpdate.quantity}, Requested: ${item.quantity}`);
          }
          
          batchToUpdate.quantity -= item.quantity;
          
          // Filter out empty batches
          const newBatches = currentBatches.filter(b => b.quantity > 0);
          
          transaction.update(productRef, { batches: newBatches });
        }
    }
    
    transaction.set(newTransactionRef, transactionPayload);
  });
  
  return { 
    id: newTransactionRef.id,
    ...transactionData,
    date: (transactionPayload.date as Timestamp).toDate().toISOString()
  };
};

export const updateTransaction = async (transactionId: string, data: Partial<Omit<Transaction, 'id'>>): Promise<void> => {
    const transactionRef = doc(db, TRANSACTIONS_COLLECTION, transactionId);

    await runTransaction(db, async (firestoreTransaction) => {
        const transactionDoc = await firestoreTransaction.get(transactionRef);
        if (!transactionDoc.exists()) {
            throw new Error("Transaction not found.");
        }
        const oldTransactionData = transactionDoc.data() as Transaction;
        
        // If the transaction was pending and is now being marked as paid, we need to deduct stock.
        if (oldTransactionData.paymentMethod === 'Pending' && (data.paymentMethod === 'Cash' || data.paymentMethod === 'Online')) {
             for (const item of oldTransactionData.items) {
                if (!item.batchId) throw new Error(`Transaction item ${item.name} is missing a batch ID.`);
                
                const productRef = doc(db, PRODUCTS_COLLECTION, item.productId);
                const productDoc = await firestoreTransaction.get(productRef);
                if (!productDoc.exists()) throw new Error(`Product with ID ${item.productId} does not exist!`);
                
                const productData = productDoc.data();
                const currentBatches: Batch[] = productData.batches || [];
                const batchIndex = currentBatches.findIndex(b => b.id === item.batchId);
                if (batchIndex === -1) throw new Error(`Batch with ID ${item.batchId} not found for product ${item.name}.`);
                
                const batchToUpdate = currentBatches[batchIndex];
                if (batchToUpdate.quantity < item.quantity) throw new Error(`Not enough stock for ${item.name} in batch ${item.batchId}. Available: ${batchToUpdate.quantity}, Requested: ${item.quantity}`);
                
                batchToUpdate.quantity -= item.quantity;
                const newBatches = currentBatches.filter(b => b.quantity > 0);
                firestoreTransaction.update(productRef, { batches: newBatches });
            }
        }
        
        firestoreTransaction.update(transactionRef, data);
    });
};

export const deleteTransaction = async (transactionId: string): Promise<void> => {
    await runTransaction(db, async (firestoreTransaction) => {
        const transactionRef = doc(db, TRANSACTIONS_COLLECTION, transactionId);
        const transactionDoc = await firestoreTransaction.get(transactionRef);

        if (!transactionDoc.exists()) {
            throw new Error("Transaction not found.");
        }

        const transactionData = transactionDoc.data() as Omit<Transaction, 'id' | 'date'> & { date: Timestamp };

        // Only restore stock for non-pending transactions
        if (transactionData.paymentMethod !== 'Pending') {
            for (const item of transactionData.items) {
                const productRef = doc(db, PRODUCTS_COLLECTION, item.productId);
                const productDoc = await firestoreTransaction.get(productRef);
    
                if (productDoc.exists() && item.batchId) {
                    const product = productDoc.data();
                    const batches: Batch[] = product.batches || [];
                    const batchIndex = batches.findIndex(b => b.id === item.batchId);
    
                    if (batchIndex > -1) {
                        batches[batchIndex].quantity += item.quantity;
                    } else {
                        // If batch was deleted, recreate it
                        batches.push({
                            id: item.batchId,
                            price: item.price,
                            quantity: item.quantity,
                            // These dates are not available in the transaction, so we'll have to use defaults
                            expiryDate: new Date().toISOString(), 
                            receivedDate: new Date().toISOString()
                        });
                    }
                    firestoreTransaction.update(productRef, { batches: batches });
                }
            }
        }

        firestoreTransaction.delete(transactionRef);
    });
};

export const deleteMultipleTransactions = async (transactionIds: string[]): Promise<void> => {
    if (transactionIds.length === 0) return;

    await runTransaction(db, async (firestoreTransaction) => {
        const productUpdates = new Map<string, Batch[]>();

        // Phase 1: Read all necessary documents.
        const transactionRefs = transactionIds.map(id => doc(db, TRANSACTIONS_COLLECTION, id));
        const transactionDocs = await Promise.all(transactionRefs.map(ref => firestoreTransaction.get(ref)));

        const stockRestores = new Map<string, { batchId: string, quantity: number, price: number }[]>();

        for (const transactionDoc of transactionDocs) {
            if (transactionDoc.exists()) {
                const tData = transactionDoc.data() as Transaction;
                if (tData.paymentMethod !== 'Pending') {
                    for (const item of tData.items) {
                        if (item.batchId) {
                            const restores = stockRestores.get(item.productId) || [];
                            restores.push({ batchId: item.batchId, quantity: item.quantity, price: item.price });
                            stockRestores.set(item.productId, restores);
                        }
                    }
                }
            }
        }

        const productIdsToUpdate = Array.from(stockRestores.keys());
        const productRefsToUpdate = productIdsToUpdate.map(id => doc(db, PRODUCTS_COLLECTION, id));
        const productDocsToUpdate = await Promise.all(productRefsToUpdate.map(ref => firestoreTransaction.get(ref)));

        // Phase 2: Prepare updates in memory.
        productDocsToUpdate.forEach((productDoc) => {
            if (productDoc.exists()) {
                const productId = productDoc.id;
                const productData = productDoc.data();
                const batches: Batch[] = productData.batches || [];
                const restores = stockRestores.get(productId) || [];

                for (const restore of restores) {
                    const batchIndex = batches.findIndex(b => b.id === restore.batchId);
                    if (batchIndex > -1) {
                        batches[batchIndex].quantity += restore.quantity;
                    } else {
                        batches.push({
                            id: restore.batchId,
                            price: restore.price,
                            quantity: restore.quantity,
                            expiryDate: new Date().toISOString(),
                            receivedDate: new Date().toISOString()
                        });
                    }
                }
                productUpdates.set(productId, batches);
            }
        });

        // Phase 3: Write all changes.
        for (const [productId, updatedBatches] of productUpdates.entries()) {
            const productRef = doc(db, PRODUCTS_COLLECTION, productId);
            firestoreTransaction.update(productRef, { batches: updatedBatches });
        }

        for (const transactionId of transactionIds) {
            const transactionRef = doc(db, TRANSACTIONS_COLLECTION, transactionId);
            firestoreTransaction.delete(transactionRef);
        }
    });
};


// User functions
export const getUsers = async (): Promise<User[]> => {
  const usersCol = collection(db, USERS_COLLECTION);
  const userSnapshot = await getDocs(query(usersCol, orderBy('name', 'asc')));
  const userList = userSnapshot.docs.map(doc => {
    const { password, ...userData } = doc.data();
    return { id: doc.id, ...userData } as User;
  });
  return userList;
};

export const getUserByEmail = async (email: string): Promise<User | null> => {
    const usersCol = collection(db, USERS_COLLECTION);
    const q = query(usersCol, where("email", "==", email), firestoreLimit(1));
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
    const productList = snapshot.docs.map(doc => {
      const data = doc.data();
      const batches = data.batches || [];
      return { 
        id: doc.id, 
        ...data,
        batches,
        stock: calculateStockFromBatches(batches)
      } as Product;
    });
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
