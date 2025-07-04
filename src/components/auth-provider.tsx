
"use client";

import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import type { User } from '@/lib/data';
import { getUserByEmail, getUserById, updateUserSession } from '@/lib/db';
import { useToast } from '@/hooks/use-toast';

type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<boolean>;
  logout: (isForced?: boolean) => void;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('sanjeevika-user');
      const storedSessionId = localStorage.getItem('sanjeevika-session-id');
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        if (parsedUser.id !== 'admin' && storedSessionId) {
          setSessionId(storedSessionId);
        }
      }
    } catch (error) {
      console.error("Failed to parse user from localStorage", error);
      localStorage.removeItem('sanjeevika-user');
      localStorage.removeItem('sanjeevika-session-id');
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
            setSessionId(null);
            localStorage.setItem('sanjeevika-user', JSON.stringify(adminUser));
            localStorage.removeItem('sanjeevika-session-id');
            router.push('/admin/dashboard');
            return true;
        }
      }

      const dbUser = await getUserByEmail(email);
      if (dbUser && dbUser.password === pass) {
        const { password, ...userToStore } = dbUser;
        const newSessionId = crypto.randomUUID();
        await updateUserSession(dbUser.id, newSessionId);

        setUser(userToStore);
        setSessionId(newSessionId);
        localStorage.setItem('sanjeevika-user', JSON.stringify(userToStore));
        localStorage.setItem('sanjeevika-session-id', newSessionId);
        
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

  const logout = (isForced = false) => {
    if (user && user.id !== 'admin') {
      updateUserSession(user.id, null).catch(err => console.error("Failed to clear session on logout", err));
    }
    setUser(null);
    setSessionId(null);
    localStorage.removeItem('sanjeevika-user');
    localStorage.removeItem('sanjeevika-session-id');
    router.push('/login');

    if (isForced) {
        toast({
            variant: "destructive",
            title: "Session Expired",
            description: "You have been logged out because another device signed in.",
        });
    }
  };

  useEffect(() => {
    if (!loading && !user && pathname !== '/login') {
      router.replace('/login');
    }
  }, [user, loading, pathname, router]);

  useEffect(() => {
    if (!user || !sessionId || user.id === 'admin') return;

    const intervalId = setInterval(async () => {
      try {
        const dbUser = await getUserById(user.id);
        if (!dbUser || dbUser.activeSessionId !== sessionId) {
          logout(true);
        }
      } catch (error) {
        console.error("Session validation error:", error);
        logout(true); // Also logout on error to be safe
      }
    }, 15000); // Check every 15 seconds

    return () => clearInterval(intervalId);
  }, [user, sessionId, logout]);


  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
