import createContextHook from "@nkzw/create-context-hook";
import { useState, useCallback, useMemo, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthUser } from "@/types";
import { supabase } from "@/lib/supabaseClient";

const CURRENT_USER_KEY = "novabox_current_user";

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadCurrentUser = useCallback(async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error("Failed to get session:", error);
        setCurrentUser(null);
        return;
      }

      if (session?.user) {
        const stored = await AsyncStorage.getItem(CURRENT_USER_KEY);
        let displayName = session.user.email?.split('@')[0] || "User";
        
        if (stored) {
          const storedUser = JSON.parse(stored) as AuthUser;
          if (storedUser.email === session.user.email) {
            displayName = storedUser.displayName;
          }
        }

        const authUser: AuthUser = {
          id: session.user.id,
          email: session.user.email || "",
          displayName,
        };

        await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(authUser));
        setCurrentUser(authUser);
        console.log("Loaded current user from session:", authUser.email);
      } else {
        await AsyncStorage.removeItem(CURRENT_USER_KEY);
        setCurrentUser(null);
        console.log("No active session found");
      }
    } catch (error) {
      console.error("Failed to load current user:", error);
      setCurrentUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    loadCurrentUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;

      if (session?.user) {
        const authUser: AuthUser = {
          id: session.user.id,
          email: session.user.email || "",
          displayName: session.user.email?.split('@')[0] || "User",
        };
        setCurrentUser(authUser);
        console.log("Auth state changed - user logged in:", authUser.email);
      } else {
        setCurrentUser(null);
        console.log("Auth state changed - user logged out");
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadCurrentUser]);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const { data, error } = await supabase.auth.signUp({
          email: email.toLowerCase(),
          password,
        });

        if (error) {
          console.error("Supabase sign up error:", error);
          if (error.message.includes("already registered")) {
            return { success: false, error: "Email already exists" };
          }
          return { success: false, error: error.message };
        }

        if (!data.user) {
          return { success: false, error: "Failed to create account" };
        }

        const authUser: AuthUser = {
          id: data.user.id,
          email: data.user.email || email.toLowerCase(),
          displayName,
        };

        await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(authUser));
        setCurrentUser(authUser);
        console.log("User signed up:", authUser.email);

        if (data.session) {
          console.log("User can login immediately (email confirmation disabled)");
          return { success: true };
        } else {
          return { 
            success: true, 
            error: "Account created. Please check your email to confirm before logging in." 
          };
        }
      } catch (error: any) {
        console.error("Sign up error:", error);
        return { success: false, error: error.message || "Failed to sign up" };
      }
    },
    []
  );

  const login = useCallback(
    async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.toLowerCase(),
          password,
        });

        if (error) {
          console.error("Supabase login error:", error);
          
          if (error.message.includes("Email not confirmed")) {
            return { success: false, error: "Please confirm your email address before logging in." };
          }
          
          if (error.message.includes("Invalid login credentials")) {
            return { success: false, error: "Invalid email or password" };
          }
          
          return { success: false, error: error.message };
        }

        if (!data.user || !data.session) {
          return { success: false, error: "Failed to login" };
        }

        const stored = await AsyncStorage.getItem(CURRENT_USER_KEY);
        let displayName = data.user.email?.split('@')[0] || "User";
        
        if (stored) {
          const storedUser = JSON.parse(stored) as AuthUser;
          if (storedUser.email === data.user.email) {
            displayName = storedUser.displayName;
          }
        }

        const authUser: AuthUser = {
          id: data.user.id,
          email: data.user.email || email.toLowerCase(),
          displayName,
        };

        await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(authUser));
        setCurrentUser(authUser);
        console.log("User logged in:", authUser.email);

        return { success: true };
      } catch (error: any) {
        console.error("Login error:", error);
        return { success: false, error: error.message || "Failed to login" };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      console.log("Logging out user...");
      await supabase.auth.signOut();
      await AsyncStorage.removeItem(CURRENT_USER_KEY);
      setCurrentUser(null);
      console.log("User logged out successfully");
    } catch (error) {
      console.error("Logout error:", error);
    }
  }, []);

  const updateDisplayName = useCallback(
    async (displayName: string): Promise<void> => {
      if (!currentUser) return;

      try {
        const updatedUser = { ...currentUser, displayName };
        await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(updatedUser));
        setCurrentUser(updatedUser);
        console.log("Display name updated:", displayName);
      } catch (error) {
        console.error("Failed to update display name:", error);
      }
    },
    [currentUser]
  );

  
  const resetPassword = useCallback(
    async (email: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email.toLowerCase());
        if (error) {
          console.error("Reset password error:", error);
          return { success: false, error: error.message || "Failed to send reset link" };
        }
        return { success: true };
      } catch (error: any) {
        console.error("Reset password error:", error);
        return { success: false, error: error.message || "Failed to send reset link" };
      }
    },
    []
  );
return useMemo(
    () => ({
      currentUser,
      isLoading,
      loadCurrentUser,
      signUp,
      login,
      logout,
      updateDisplayName,
      resetPassword,
    }),
    [currentUser, isLoading, loadCurrentUser, signUp, login, logout, updateDisplayName, resetPassword]
  );
});
