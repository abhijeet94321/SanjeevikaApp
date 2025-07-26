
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
  QueryConstraint,
  DocumentReference,
  DocumentSnapshot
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

  const stock = calculateStockFromBatches(productData.batches || []);
  const dataToAdd = {
    name: productData.name,
    group: productData.group,
    batches: productData.batches || [],
    stock: stock,
  };
  await setDoc(productDocRef, dataToAdd);
  return { 
      ...productData,
      stock,
  };
};

export const updateProduct = async (productId: string, data: Partial<Omit<Product, 'id' | 'stock'>>): Promise<void> => {
  const productDoc = doc(db, PRODUCTS_COLLECTION, productId);
  const dataToUpdate: Partial<Product> = { ...data };

  if (data.batches) {
      dataToUpdate.stock = calculateStockFromBatches(data.batches);
  }
  
  await updateDoc(productDoc, dataToUpdate);
};

export const deleteProduct = async (productId: string): Promise<void> => {
  const productDoc = doc(db, PRODUCTS_COLLECTION, productId);
  await deleteDoc(productDoc);
};

export const deleteMultipleProducts = async (productIds: string[]): Promise<void> => {
    if (productIds.length === 0) return;
  
    await runTransaction(db, async (firestoreTransaction) => {
        for (const productId of productIds) {
            const productRef = doc(db, PRODUCTS_COLLECTION, productId);
            firestoreTransaction.delete(productRef);
        }
    });
};

export const bulkUpdateInventory = async (csvContent: string): Promise<{updatedProducts: number, updatedBatches: number}> => {
    await runTransaction(db, async (transaction) => {
        const lines = csvContent.split('\n').filter(line => line.trim() !== '');
        if (lines.length <= 1) {
            throw new Error("CSV file is empty or contains only headers.");
        }
        const headers = lines[0].split(',').map(h => h.trim());
        const data = lines.slice(1).map(line => {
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
    
        const productIdsFromCsv = [...new Set(data.map(row => row.productId).filter(id => id))];
        if (productIdsFromCsv.length === 0) {
            throw new Error("No valid product IDs found in the CSV data.");
        }
        
        // Phase 1: Read all product documents first.
        const productRefs = productIdsFromCsv.map(id => doc(db, PRODUCTS_COLLECTION, id));
        const productDocs = await Promise.all(productRefs.map(ref => transaction.get(ref)));
        
        const productsDataMap = new Map<string, { name: string, group: string, batches: Batch[], stock: number }>();
        productDocs.forEach((docSnap, index) => {
            const id = productIdsFromCsv[index];
            if (docSnap.exists()) {
                productsDataMap.set(id, docSnap.data() as { name: string, group: string, batches: Batch[], stock: number });
            }
        });

        // Phase 2: Process updates in memory.
        const finalProductStates = new Map<string, { name: string, group: string, batches: Batch[], stock: number }>();

        for (const row of data) {
            const { productId, productName, group, price, batchId, quantity, expiryDate, receivedDate } = row;
            if (!productId || !productName || !group || !price || !batchId || !quantity || !expiryDate || !receivedDate) {
                console.warn("Skipping row with missing data:", row);
                continue;
            }

            let productState = finalProductStates.get(productId) || productsDataMap.get(productId);
            
            if (!productState) { 
                productState = { name: productName, group, batches: [], stock: 0 };
            } else { 
                productState = JSON.parse(JSON.stringify(productState));
            }
            
            productState.name = productName;
            productState.group = group;

            const existingBatchIndex = productState.batches.findIndex(b => b.id === batchId);
            const newBatchData = {
                id: batchId,
                price: parseFloat(price),
                quantity: parseInt(quantity, 10),
                expiryDate: new Date(expiryDate).toISOString(),
                receivedDate: new Date(receivedDate).toISOString()
            };

            if (existingBatchIndex !== -1) {
                productState.batches[existingBatchIndex] = newBatchData;
            } else {
                productState.batches.push(newBatchData);
            }
            
            productState.stock = calculateStockFromBatches(productState.batches);
            finalProductStates.set(productId, productState);
        }
        
        // Phase 3: Commit all write operations.
        for (const [id, dataToSet] of finalProductStates.entries()) {
             const productRef = doc(db, PRODUCTS_COLLECTION, id);
             transaction.set(productRef, dataToSet);
        }
    });
    
    return { updatedProducts: 0, updatedBatches: 0 };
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

export const getPendingTransactions = async (): Promise<Transaction[]> => {
  const transactionsCol = collection(db, TRANSACTIONS_COLLECTION);
  const q = query(transactionsCol, where('paymentMethod', '==', 'Pending'));
  const transactionSnapshot = await getDocs(q);
  
  const transactionList = transactionSnapshot.docs.map(doc => {
      const data = doc.data();
      return { 
          id: doc.id, 
          ...data,
          date: (data.date as Timestamp).toDate().toISOString()
      } as Transaction
  });
  
  // Sort by date in ascending order (oldest first) in the application code
  return transactionList.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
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
    // Phase 1: Read all necessary documents
    const productRefsMap = new Map<string, DocumentReference>();
    if (transactionData.paymentMethod !== 'Pending') {
      for (const item of transactionData.items) {
        if (!productRefsMap.has(item.productId)) {
          productRefsMap.set(item.productId, doc(db, PRODUCTS_COLLECTION, item.productId));
        }
      }
    }
    const productDocs = await Promise.all(
        Array.from(productRefsMap.values()).map(ref => transaction.get(ref))
    );
    const productDocsMap = new Map<string, DocumentSnapshot>();
    productDocs.forEach(doc => productDocsMap.set(doc.id, doc));

    // Phase 2: Process logic and prepare updates in memory
    const productUpdates = new Map<string, Partial<Product>>();
    if (transactionData.paymentMethod !== 'Pending') {
      for (const item of transactionData.items) {
        const productDoc = productDocsMap.get(item.productId);
        if (!productDoc || !productDoc.exists()) throw new Error(`Product with ID ${item.productId} does not exist!`);
        
        const productData = productDoc.data();
        const currentBatches: Batch[] = JSON.parse(JSON.stringify(productData.batches || []));
        
        const batchIndex = currentBatches.findIndex(b => b.id === item.batchId);
        if (batchIndex === -1) throw new Error(`Batch with ID ${item.batchId} not found for product ${item.name}.`);
        
        const batchToUpdate = currentBatches[batchIndex];
        if (batchToUpdate.quantity < item.quantity) {
            throw new Error(`Not enough stock for ${item.name} in batch ${item.batchId}. Available: ${batchToUpdate.quantity}, Requested: ${item.quantity}`);
        }
        
        batchToUpdate.quantity -= item.quantity;
        
        const updatedBatches = currentBatches.filter(b => b.quantity > 0)
        productUpdates.set(item.productId, { 
            batches: updatedBatches,
            stock: calculateStockFromBatches(updatedBatches)
        });
      }
    }

    // Phase 3: Write all changes
    for (const [productId, updates] of productUpdates.entries()) {
        const productRef = productRefsMap.get(productId)!;
        transaction.update(productRef, updates);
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
        // 1. Read Phase
        const transactionDoc = await firestoreTransaction.get(transactionRef);
        if (!transactionDoc.exists()) {
            throw new Error("Transaction not found.");
        }
        const oldTransactionData = transactionDoc.data() as Transaction;
        
        const stockNeedsDeduction = oldTransactionData.paymentMethod === 'Pending' && (data.paymentMethod === 'Cash' || data.paymentMethod === 'Online');

        const productRefsMap = new Map<string, DocumentReference>();
        if (stockNeedsDeduction) {
            for (const item of oldTransactionData.items) {
                if (!productRefsMap.has(item.productId)) {
                    productRefsMap.set(item.productId, doc(db, PRODUCTS_COLLECTION, item.productId));
                }
            }
        }
        const productDocs = stockNeedsDeduction 
            ? await Promise.all(Array.from(productRefsMap.values()).map(ref => firestoreTransaction.get(ref)))
            : [];
        const productDocsMap = new Map<string, DocumentSnapshot>();
        productDocs.forEach(doc => productDocsMap.set(doc.id, doc));

        // 2. Logic Phase (calculate stock changes)
        const productUpdates = new Map<string, Partial<Product>>();
        if (stockNeedsDeduction) {
            for (const item of oldTransactionData.items) {
                const productDoc = productDocsMap.get(item.productId);
                if (!productDoc || !productDoc.exists()) throw new Error(`Product with ID ${item.productId} does not exist!`);
                if (!item.batchId) throw new Error(`Transaction item ${item.name} is missing a batch ID.`);

                const productData = productDoc.data();
                const currentBatches: Batch[] = JSON.parse(JSON.stringify(productData.batches || []));
                const batchIndex = currentBatches.findIndex(b => b.id === item.batchId);
                if (batchIndex === -1) throw new Error(`Batch with ID ${item.batchId} not found for product ${item.name}.`);

                const batchToUpdate = currentBatches[batchIndex];
                if (batchToUpdate.quantity < item.quantity) throw new Error(`Not enough stock for ${item.name} in batch ${item.batchId}.`);
                
                batchToUpdate.quantity -= item.quantity;
                const updatedBatches = currentBatches.filter(b => b.quantity > 0);
                productUpdates.set(item.productId, { 
                    batches: updatedBatches,
                    stock: calculateStockFromBatches(updatedBatches)
                });
            }
        }

        // 3. Write Phase
        for (const [productId, updates] of productUpdates.entries()) {
            const productRef = productRefsMap.get(productId)!;
            firestoreTransaction.update(productRef, updates);
        }
        firestoreTransaction.update(transactionRef, data);
    });
};


export const deleteTransaction = async (transactionId: string): Promise<void> => {
    await runTransaction(db, async (firestoreTransaction) => {
        // 1. Read Phase
        const transactionRef = doc(db, TRANSACTIONS_COLLECTION, transactionId);
        const transactionDoc = await firestoreTransaction.get(transactionRef);

        if (!transactionDoc.exists()) {
            throw new Error("Transaction not found.");
        }

        const transactionData = transactionDoc.data() as Omit<Transaction, 'id' | 'date'> & { date: Timestamp };

        const stockNeedsRestoring = transactionData.paymentMethod !== 'Pending';
        const productRefsMap = new Map<string, DocumentReference>();
        if (stockNeedsRestoring) {
            for (const item of transactionData.items) {
                if (!productRefsMap.has(item.productId)) {
                    productRefsMap.set(item.productId, doc(db, PRODUCTS_COLLECTION, item.productId));
                }
            }
        }
        const productDocs = stockNeedsRestoring
            ? await Promise.all(Array.from(productRefsMap.values()).map(ref => firestoreTransaction.get(ref)))
            : [];
        const productDocsMap = new Map<string, DocumentSnapshot>();
        productDocs.forEach(doc => productDocsMap.set(doc.id, doc));

        // 2. Logic Phase (calculate stock changes)
        const productUpdates = new Map<string, Partial<Product>>();
        if (stockNeedsRestoring) {
            for (const item of transactionData.items) {
                const productDoc = productDocsMap.get(item.productId);
                if (productDoc && productDoc.exists() && item.batchId) {
                    const productData = productDoc.data();
                    const batches: Batch[] = JSON.parse(JSON.stringify(productData.batches || []));
                    const batchIndex = batches.findIndex(b => b.id === item.batchId);
    
                    if (batchIndex > -1) {
                        batches[batchIndex].quantity += item.quantity;
                    } else {
                        batches.push({
                            id: item.batchId,
                            price: item.price,
                            quantity: item.quantity,
                            expiryDate: new Date().toISOString(), 
                            receivedDate: new Date().toISOString()
                        });
                    }
                    productUpdates.set(item.productId, { 
                        batches: batches,
                        stock: calculateStockFromBatches(batches)
                    });
                }
            }
        }

        // 3. Write Phase
        for(const [productId, updates] of productUpdates.entries()) {
            const productRef = productRefsMap.get(productId)!;
            firestoreTransaction.update(productRef, updates);
        }
        firestoreTransaction.delete(transactionRef);
    });
};

export const deleteMultipleTransactions = async (transactionIds: string[]): Promise<void> => {
    if (transactionIds.length === 0) return;

    await runTransaction(db, async (firestoreTransaction) => {
        // Phase 1: Read all necessary documents.
        const transactionRefs = transactionIds.map(id => doc(db, TRANSACTIONS_COLLECTION, id));
        const transactionDocs = await Promise.all(transactionRefs.map(ref => firestoreTransaction.get(ref)));

        const stockRestores = new Map<string, { batchId: string, quantity: number, price: number }[]>();
        const productIdsToRead = new Set<string>();

        for (const transactionDoc of transactionDocs) {
            if (transactionDoc.exists()) {
                const tData = transactionDoc.data() as Transaction;
                if (tData.paymentMethod !== 'Pending') {
                    for (const item of tData.items) {
                        if (item.batchId) {
                            productIdsToRead.add(item.productId);
                            const restores = stockRestores.get(item.productId) || [];
                            restores.push({ batchId: item.batchId, quantity: item.quantity, price: item.price });
                            stockRestores.set(item.productId, restores);
                        }
                    }
                }
            }
        }

        const productRefsToUpdate = Array.from(productIdsToRead).map(id => doc(db, PRODUCTS_COLLECTION, id));
        const productDocsToUpdate = await Promise.all(productRefsToUpdate.map(ref => firestoreTransaction.get(ref)));
        const productDataMap = new Map<string, any>();
        productDocsToUpdate.forEach(pDoc => {
            if(pDoc.exists()){
                productDataMap.set(pDoc.id, pDoc.data());
            }
        })


        // Phase 2: Prepare updates in memory.
        const productUpdates = new Map<string, Partial<Product>>();
        for(const [productId, restores] of stockRestores.entries()){
             const productData = productDataMap.get(productId);
             if(productData){
                 const batches: Batch[] = JSON.parse(JSON.stringify(productData.batches || []));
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
                productUpdates.set(productId, { 
                    batches: batches,
                    stock: calculateStockFromBatches(batches)
                });
             }
        }

        // Phase 3: Write all changes.
        for (const [productId, updates] of productUpdates.entries()) {
            const productRef = doc(db, PRODUCTS_COLLECTION, productId);
            firestoreTransaction.update(productRef, updates);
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
    if (userId === 'admin') {
         return { id:'admin', name: 'Admin User', email: 'admin@sanjeevika.com', role: 'admin', isActive: true };
    }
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

export const listenToUsers = (callback: (users: User[]) => void) => {
  const usersCol = collection(db, USERS_COLLECTION);
  const q = query(usersCol, orderBy('name', 'asc'));
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const userList = snapshot.docs.map(doc => {
      const { password, ...userData } = doc.data();
      return { id: doc.id, ...userData } as User;
    });
    callback(userList);
  }, (error) => {
    console.error("Error listening to users:", error);
  });
  return unsubscribe;
};
