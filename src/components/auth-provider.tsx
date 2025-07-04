"use client";

import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';

type User = {
  name: string;
  email: string;
  role: 'admin' | 'representative';
  group?: string;
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<boolean>;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const MOCK_USERS = {
  'admin@sanjeevika.com': { name: 'Admin User', role: 'admin' as const },
  'rep1@sanjeevika.com': { name: 'David', role: 'representative' as const, group: 'Group 1' },
  'rep2@sanjeevika.com': { name: 'Emily', role: 'representative' as const, group: 'Group 2' },
  'rep3a@sanjeevika.com': { name: 'Alice', role: 'representative' as const, group: 'Group 3' },
  'rep3b@sanjeevika.com': { name: 'Bob', role: 'representative' as const, group: 'Group 3' },
  'rep4@sanjeevika.com': { name: 'Frank', role: 'representative' as const, group: 'Group 4' },
  'rep5@sanjeevika.com': { name: 'Grace', role: 'representative' as const, group: 'Group 5' },
  'rep6@sanjeevika.com': { name: 'Henry', role: 'representative' as const, group: 'Group 6' },
  'rep7@sanjeevika.com': { name: 'Ivy', role: 'representative' as const, group: 'Group 7' },
  'rep8@sanjeevika.com': { name: 'Jack', role: 'representative' as const, group: 'Group 8' },
  'rep9@sanjeevika.com': { name: 'Kate', role: 'representative' as const, group: 'Group 9' },
  'rep10@sanjeevika.com': { name: 'Leo', role: 'representative' as const, group: 'Group 10' },
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('sanjeevika-user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } catch (error) {
      console.error("Failed to parse user from localStorage", error);
      localStorage.removeItem('sanjeevika-user');
    } finally {
      setLoading(false);
    }
  }, []);
  
  const login = async (email: string, pass: string): Promise<boolean> => {
    setLoading(true);
    const mockUserData = MOCK_USERS[email as keyof typeof MOCK_USERS];
    if (mockUserData && pass === 'password') {
      const userData: User = { ...mockUserData, email };
      setUser(userData);
      localStorage.setItem('sanjeevika-user', JSON.stringify(userData));
      setLoading(false);
      if (userData.role === 'admin') {
        router.push('/admin/dashboard');
      } else {
        router.push('/dashboard');
      }
      return true;
    }
    setLoading(false);
    return false;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('sanjeevika-user');
    router.push('/login');
  };

  useEffect(() => {
    if (!loading && !user && pathname !== '/login') {
      router.replace('/login');
    }
  }, [user, loading, pathname, router]);


  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
