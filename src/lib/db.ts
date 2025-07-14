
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
  limit,
  getDoc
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

export const addProduct = async (productData: Omit<Product, 'id' | 'stock'>): Promise<Product> => {
  const productsCol = collection(db, PRODUCTS_COLLECTION);
  const dataToAdd = {
    name: productData.name,
    group: productData.group,
    price: productData.price,
    batches: productData.batches || [],
  };
  const docRef = await addDoc(productsCol, dataToAdd);
  return { 
      id: docRef.id, 
      ...dataToAdd, 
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
    const headers = lines[0].split(',').map(h => h.trim());
    const data = lines.slice(1).map(line => {
        const values = line.split(',');
        const rowData: {[key: string]: any} = {};
        headers.forEach((header, index) => {
            rowData[header] = values[index]?.trim();
        });
        return rowData;
    });

    let updatedProducts = 0;
    let updatedBatches = 0;

    await runTransaction(db, async (transaction) => {
        const productsMap = new Map<string, {name: string, group: string, price: number, batches: Batch[]}>();
        const existingProductIds = new Set<string>();

        // Pre-fetch all products to check existence and current data
        const allProducts = await getProducts();
        allProducts.forEach(p => {
            existingProductIds.add(p.id);
            productsMap.set(p.id, {
                name: p.name,
                group: p.group,
                price: p.price,
                batches: p.batches || []
            });
        });

        for (const row of data) {
            const { productId, productName, group, price, batchId, quantity, expiryDate, receivedDate } = row;

            if (!productName || !group || !price || !quantity || !expiryDate || !receivedDate) {
                console.warn("Skipping row with missing data:", row);
                continue;
            }
            
            let currentProduct: {name: string, group: string, price: number, batches: Batch[]};
            let isNewProduct = false;

            if (productId && existingProductIds.has(productId)) {
                currentProduct = productsMap.get(productId)!;
            } else {
                 const newProductId = productId || doc(collection(db, PRODUCTS_COLLECTION)).id;
                 if (!productsMap.has(newProductId)) {
                    isNewProduct = true;
                    currentProduct = { name: productName, group, price: parseFloat(price), batches: [] };
                    productsMap.set(newProductId, currentProduct);
                 } else {
                    currentProduct = productsMap.get(newProductId)!;
                 }
            }

            // Update product details if provided
            currentProduct.name = productName;
            currentProduct.group = group;
            currentProduct.price = parseFloat(price);

            const batchExists = currentProduct.batches.some(b => b.id === batchId);
            if (batchExists) {
                // Update existing batch
                currentProduct.batches = currentProduct.batches.map(b => b.id === batchId ? { ...b, quantity: parseInt(quantity), expiryDate: new Date(expiryDate).toISOString(), receivedDate: new Date(receivedDate).toISOString() } : b);
            } else {
                // Add new batch
                currentProduct.batches.push({
                    id: batchId || crypto.randomUUID(),
                    quantity: parseInt(quantity),
                    expiryDate: new Date(expiryDate).toISOString(),
                    receivedDate: new Date(receivedDate).toISOString()
                });
            }

            if (isNewProduct) updatedProducts++;
            updatedBatches++;
        }
        
        // Commit all changes to Firestore
        for (const [id, productData] of productsMap.entries()) {
             const productRef = doc(db, PRODUCTS_COLLECTION, id);
             if (existingProductIds.has(id)) {
                transaction.update(productRef, productData);
             } else {
                transaction.set(productRef, productData);
             }
        }
    });
    
    return { updatedProducts, updatedBatches };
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
    const productUpdates: { ref: any, newBatches: Batch[] }[] = [];
    
    for (const item of transactionData.items) {
      const productRef = doc(db, PRODUCTS_COLLECTION, item.productId);
      const productDoc = await transaction.get(productRef);
      
      if (!productDoc.exists()) {
        throw new Error(`Product with ID ${item.productId} does not exist!`);
      }
      
      const productData = productDoc.data();
      const currentBatches: Batch[] = (productData.batches || []).sort(
          (a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
      );
      const currentStock = calculateStockFromBatches(currentBatches);
      
      if (currentStock < item.quantity) {
          throw new Error(`Not enough stock for ${item.name}. Available: ${currentStock}, Requested: ${item.quantity}`);
      }
      
      let quantityToDeduct = item.quantity;
      const newBatches: Batch[] = [];

      for (const batch of currentBatches) {
          if (quantityToDeduct <= 0) {
              newBatches.push(batch);
              continue;
          }

          if (batch.quantity >= quantityToDeduct) {
              newBatches.push({ ...batch, quantity: batch.quantity - quantityToDeduct });
              quantityToDeduct = 0;
          } else {
              quantityToDeduct -= batch.quantity;
              // Batch is fully used, so don't add it back unless it's not empty
          }
      }
      
      productUpdates.push({ ref: productRef, newBatches: newBatches.filter(b => b.quantity > 0) });
    }

    for (const update of productUpdates) {
      transaction.update(update.ref, { batches: update.newBatches });
    }
    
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

        for (const item of transactionData.items) {
            const productRef = doc(db, PRODUCTS_COLLECTION, item.productId);
            const productDoc = await firestoreTransaction.get(productRef);
            if (productDoc.exists()) {
                const product = productDoc.data();
                // This is a simplified stock restoration. A proper implementation
                // would need to know which batch to restore to, or create a new one.
                // For now, we find the first batch and add stock back to it or create a new one.
                const batches: Batch[] = product.batches || [];
                if (batches.length > 0) {
                    batches[0].quantity += item.quantity;
                } else {
                    batches.push({ id: crypto.randomUUID(), quantity: item.quantity, expiryDate: new Date().toISOString(), receivedDate: new Date().toISOString() });
                }
                firestoreTransaction.update(productRef, { batches: batches });
            }
        }

        firestoreTransaction.delete(transactionRef);
    });
};

export const deleteMultipleTransactions = async (transactionIds: string[]): Promise<void> => {
    if (transactionIds.length === 0) return;

    await runTransaction(db, async (firestoreTransaction) => {
        const productStockRestores = new Map<string, number>();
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
                const currentRestore = productStockRestores.get(item.productId) || 0;
                productStockRestores.set(item.productId, currentRestore + item.quantity);
            }
        }

        const productIds = Array.from(productStockRestores.keys());
        if (productIds.length > 0) {
            for (const [productId, quantityToRestore] of productStockRestores.entries()) {
                const productRef = doc(db, PRODUCTS_COLLECTION, productId);
                const productDoc = await firestoreTransaction.get(productRef);
                if (productDoc.exists()) {
                    const product = productDoc.data();
                    const batches: Batch[] = product.batches || [];
                    if (batches.length > 0) {
                        batches[0].quantity += quantityToRestore;
                    } else {
                         batches.push({ id: crypto.randomUUID(), quantity: quantityToRestore, expiryDate: new Date().toISOString(), receivedDate: new Date().toISOString() });
                    }
                    firestoreTransaction.update(productRef, { batches: batches });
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

    