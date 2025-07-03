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
  'rep-north@sanjeevika.com': { name: 'North Rep', role: 'representative' as const, group: 'North Zone' },
  'rep-south@sanjeevika.com': { name: 'South Rep', role: 'representative' as const, group: 'South Zone' },
  'rep-east@sanjeevika.com': { name: 'East Rep', role: 'representative' as const, group: 'East Zone' },
  'rep-west@sanjeevika.com': { name: 'West Rep', role: 'representative' as const, group: 'West Zone' },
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
