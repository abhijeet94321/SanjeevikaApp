
"use client";

import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import type { User } from '@/lib/data';
import { getUserByEmail } from '@/lib/db';

type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<boolean>;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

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

    try {
      // Default admin bootstrap
      if (email === 'admin@sanjeevika.com' && pass === 'password') {
        const dbUser = await getUserByEmail(email);
        if (!dbUser) {
            const adminUser: User = { id:'admin', name: 'Admin User', email, role: 'admin' };
            setUser(adminUser);
            localStorage.setItem('sanjeevika-user', JSON.stringify(adminUser));
            router.push('/admin/dashboard');
            return true;
        }
      }

      const dbUser = await getUserByEmail(email);
      if (dbUser && dbUser.password === pass) {
        const { password, ...userToStore } = dbUser;
        setUser(userToStore);
        localStorage.setItem('sanjeevika-user', JSON.stringify(userToStore));
        
        if (userToStore.role === 'admin') {
          router.push('/admin/dashboard');
        } else {
          router.push('/dashboard');
        }
        return true;
      }
    } catch (error) {
        console.error("Login error:", error);
    } finally {
        setLoading(false);
    }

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
