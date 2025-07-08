
"use client";

import React, { createContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import type { User } from '@/lib/data';
import { getUserByEmail, getUserById, updateUserSession } from '@/lib/db';
import { useToast } from '@/hooks/use-toast';

type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<boolean>;
  logout: (isForced?: boolean, message?: string) => void;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const logout = useCallback((isForced = false, message?: string) => {
    // The user object from state might be stale if called from a long-running interval.
    // However, its `id` is what we need to attempt a session update, which is a best-effort call.
    if (user && user.id !== 'admin') {
      updateUserSession(user.id, null).catch(err => console.error("Failed to clear session on logout (user may have been deleted).", err));
    }
    setUser(null);
    setSessionId(null);
    localStorage.removeItem('verdant-sales-user');
    localStorage.removeItem('verdant-sales-session-id');
    router.push('/login');

    if (isForced) {
        toast({
            variant: "destructive",
            title: "Session Time-out",
            description: message || "You have been logged out.",
        });
    }
  }, [user, router, toast]);
  
  // A ref to hold the latest logout function, avoiding stale closures in setInterval
  const logoutRef = useRef(logout);
  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);


  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('verdant-sales-user');
      const storedSessionId = localStorage.getItem('verdant-sales-session-id');
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        // Ensure the stored user object is valid before setting it in state
        if (parsedUser && parsedUser.id) {
            setUser(parsedUser);
            if (parsedUser.id !== 'admin' && storedSessionId) {
                setSessionId(storedSessionId);
            }
        } else {
             // Clear invalid data from storage
            localStorage.removeItem('verdant-sales-user');
            localStorage.removeItem('verdant-sales-session-id');
        }
      }
    } catch (error) {
      console.error("Failed to parse user from localStorage", error);
      localStorage.removeItem('verdant-sales-user');
      localStorage.removeItem('verdant-sales-session-id');
    } finally {
      setLoading(false);
    }
  }, []);
  
  const login = useCallback(async (email: string, pass: string): Promise<boolean> => {
    setLoading(true);
    try {
      // Default admin bootstrap
      if (email === 'admin@sanjeevika.com' && pass === 'password') {
        const dbUser = await getUserByEmail(email);
        if (!dbUser) {
            const adminUser: User = { id:'admin', name: 'Admin User', email, role: 'admin', isActive: true };
            setUser(adminUser);
            setSessionId(null);
            localStorage.setItem('verdant-sales-user', JSON.stringify(adminUser));
            localStorage.removeItem('verdant-sales-session-id');
            router.push('/admin/dashboard');
            return true;
        }
      }

      const dbUser = await getUserByEmail(email);

      if (!dbUser) {
        toast({
          variant: "destructive",
          title: "Login Failed",
          description: "Invalid username or password.",
        });
        return false;
      }
      
      if (dbUser.isActive === false) {
        toast({
            variant: "destructive",
            title: "Login Failed",
            description: "Please reach out to Admin for access.",
        });
        return false;
      }

      if (dbUser.password !== pass) {
        toast({
          variant: "destructive",
          title: "Login Failed",
          description: "Invalid username or password.",
        });
        return false;
      }

      const { password, ...userToStore } = dbUser;
      const newSessionId = crypto.randomUUID();
      await updateUserSession(dbUser.id, newSessionId);

      setUser(userToStore);
      setSessionId(newSessionId);
      localStorage.setItem('verdant-sales-user', JSON.stringify(userToStore));
      localStorage.setItem('verdant-sales-session-id', newSessionId);
      
      if (userToStore.role === 'admin') {
        router.push('/admin/dashboard');
      } else {
        router.push('/dashboard');
      }
      return true;

    } catch (error) {
        console.error("Login error:", error);
    } finally {
        setLoading(false);
    }
    return false;
  }, [router, toast]);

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
        if (!dbUser) {
          logoutRef.current(true, "Your user account no longer exists. Please contact an administrator.");
        } else if (dbUser.isActive === false) {
          logoutRef.current(true, "Your account has been deactivated. Please contact an administrator.");
        } else if (dbUser.activeSessionId !== sessionId) {
          logoutRef.current(true, "You have been logged out because another device signed in.");
        }
      } catch (error) {
        console.error("Session validation error:", error);
        logoutRef.current(true, "Your session is no longer valid.");
      }
    }, 15000); // Check every 15 seconds

    return () => clearInterval(intervalId);
  }, [user, sessionId]);


  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
