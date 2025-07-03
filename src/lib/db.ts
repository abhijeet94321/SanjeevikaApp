'use client';

import type { Product, Transaction } from './data';
import { products as initialProducts, transactions as initialTransactions } from './data';

const PRODUCTS_KEY = 'sanjeevika-products';
const TRANSACTIONS_KEY = 'sanjeevika-transactions';

const getFromStorage = <T>(key: string, initialData: T): T => {
  if (typeof window === 'undefined') {
    return initialData;
  }
  try {
    const item = window.localStorage.getItem(key);
    if (item) {
      return JSON.parse(item);
    } else {
      setInStorage(key, initialData);
      return initialData;
    }
  } catch (error) {
    console.error(`Error reading from localStorage key “${key}”:`, error);
    return initialData;
  }
};

const setInStorage = <T>(key: string, data: T) => {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error(`Error writing to localStorage key “${key}”:`, error);
  }
};


// Product functions
export const getProducts = (): Product[] => {
  return getFromStorage<Product[]>(PRODUCTS_KEY, initialProducts);
};

export const addProduct = (product: Omit<Product, 'id'>): Product => {
  const products = getProducts();
  const newProduct: Product = { ...product, id: `P${Date.now()}` };
  const updatedProducts = [newProduct, ...products];
  setInStorage(PRODUCTS_KEY, updatedProducts);
  return newProduct;
};

export const updateProduct = (updatedProduct: Product): Product => {
  let products = getProducts();
  products = products.map(p => p.id === updatedProduct.id ? updatedProduct : p);
  setInStorage(PRODUCTS_KEY, products);
  return updatedProduct;
};

export const deleteProduct = (productId: string) => {
  let products = getProducts();
  products = products.filter(p => p.id !== productId);
  setInStorage(PRODUCTS_KEY, products);
};

// Transaction functions
export const getTransactions = (): Transaction[] => {
  return getFromStorage<Transaction[]>(TRANSACTIONS_KEY, initialTransactions);
};

export const addTransaction = (transactionData: Omit<Transaction, 'id' | 'date'>) => {
  const transactions = getTransactions();
  const products = getProducts();

  const newTransaction: Transaction = {
    ...transactionData,
    id: `T${Date.now()}`,
    date: new Date().toISOString(),
  };

  // Update stock
  let productsUpdated = false;
  newTransaction.items.forEach(item => {
    const productIndex = products.findIndex(p => p.id === item.productId);
    if (productIndex > -1) {
      products[productIndex].stock -= item.quantity;
      productsUpdated = true;
    }
  });

  if (productsUpdated) {
      setInStorage(PRODUCTS_KEY, products);
  }

  const updatedTransactions = [newTransaction, ...transactions];
  setInStorage(TRANSACTIONS_KEY, updatedTransactions);
  return newTransaction;
};
