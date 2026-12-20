/**
 * src/context/AuthContext.tsx
 * ============================================================================
 * Centralized Authentication & Guest Mode Provider.
 * Supports Authenticated Students and Ephemeral Guest Learners.
 * ============================================================================
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
} from "react";
import { User, LoginRequest, RegisterRequest } from "../types/api";
import { authApi } from "../api/services";
import { AUTH_TOKEN_KEY, ApiError } from "../api/client";

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  continueAsGuest: () => void;
  logout: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(AUTH_TOKEN_KEY),
  );
  const [isGuest, setIsGuest] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const continueAsGuest = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
    setUser(null);
    setIsGuest(true);
    setError(null);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
    setUser(null);
    setIsGuest(true); // Automatically drop back to Guest mode on logout
    setError(null);
  }, []);

  /**
   * Session Hydration on initial application mount.
   * If a JWT exists, validate it. If not, activate Guest Mode immediately.
   */
  useEffect(() => {
    const hydrateSession = async () => {
      const storedToken = localStorage.getItem(AUTH_TOKEN_KEY);

      if (!storedToken) {
        // No token -> Instant Guest Mode (Zero friction)
        setIsGuest(true);
        setIsLoading(false);
        return;
      }

      try {
        const currentUser = await authApi.getMe();
        setUser(currentUser);
        setToken(storedToken);
        setIsGuest(false);
      } catch {
        // Stale or invalid token -> Revert to Guest Mode
        localStorage.removeItem(AUTH_TOKEN_KEY);
        setToken(null);
        setUser(null);
        setIsGuest(true);
      } finally {
        setIsLoading(false);
      }
    };

    hydrateSession();
  }, []);

  /**
   * Global 401 Unauthorized event listener from Axios interceptor.
   */
  useEffect(() => {
    const handleUnauthorizedEvent = () => {
      logout();
    };

    window.addEventListener("auth:unauthorized", handleUnauthorizedEvent);
    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorizedEvent);
    };
  }, [logout]);

  /**
   * Logs in a user, stores the JWT, and deactivates Guest Mode.
   */
  const login = async (credentials: LoginRequest): Promise<void> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await authApi.login(credentials);
      localStorage.setItem(AUTH_TOKEN_KEY, response.access_token);
      setToken(response.access_token);
      setUser(response.user);
      setIsGuest(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Login failed. Please check your credentials and try again.");
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Registers a new user and automatically logs them in.
   */
  const register = async (data: RegisterRequest): Promise<void> => {
    setIsLoading(true);
    setError(null);

    try {
      await authApi.register(data);
      await login({ email: data.email, password: data.password });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Registration failed. Please verify your details.");
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const value: AuthContextType = {
    user,
    token,
    isAuthenticated: !!user && !!token,
    isGuest,
    isLoading,
    error,
    login,
    register,
    continueAsGuest,
    logout,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export default AuthContext;
