/**
 * src/api/client.ts
 * ============================================================================
 * Centralized Axios HTTP Client Singleton with Request & Response Interceptors.
 * Handles JWT authentication, error normalization, and session expiration.
 * ============================================================================
 */

import axios, {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from "axios";
import { ApiErrorResponse } from "../types/api";

export const AUTH_TOKEN_KEY = "auth_token";

/**
 * Standardized Application Error for UI Consumption
 */
export class ApiError extends Error {
  public statusCode: number;
  public details: string | string[];

  constructor(
    message: string,
    statusCode: number = 500,
    details: string | string[] = message,
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Base URL determination:
 * Defaults to '/api' so Vite reverse-proxy forwards requests to FastAPI (http://localhost:8000/api).
 */
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

export const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000, // 30 seconds timeout for AI generation / embeddings
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

/**
 * Request Interceptor:
 * Attaches the Bearer JWT token from localStorage to every outgoing request.
 */
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  },
);

/**
 * Response Interceptor:
 * Intercepts responses, normalizes error messages, and handles 401 Unauthorized events.
 */
apiClient.interceptors.response.use(
  (response) => {
    // Return the response as-is when successful (status 2xx)
    return response;
  },
  (error: AxiosError<ApiErrorResponse>) => {
    // 1. Handle Network or Timeout Errors
    if (!error.response) {
      const networkError = new ApiError(
        "Unable to connect to the backend server. Please verify the backend is running.",
        0,
        error.message || "Network Error",
      );
      return Promise.reject(networkError);
    }

    const { status, data } = error.response;

    // 2. Handle 401 Unauthorized (Expired / Invalid Token)
    if (status === 401) {
      const hadToken = Boolean(localStorage.getItem(AUTH_TOKEN_KEY));
      localStorage.removeItem(AUTH_TOKEN_KEY);
      // Only dispatch unauthorized event if the client was previously authenticated
      if (hadToken) {
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }
    }

    // 3. Extract and normalize error message from FastAPI / Pydantic response
    let normalizedMessage = "An unexpected error occurred.";
    let normalizedDetails: string | string[] = normalizedMessage;

    if (data && data.detail) {
      if (typeof data.detail === "string") {
        normalizedMessage = data.detail;
        normalizedDetails = data.detail;
      } else if (Array.isArray(data.detail)) {
        // Pydantic validation errors array
        const validationMessages = data.detail.map((err) => {
          const field = err.loc ? err.loc.join(".") : "field";
          return `${field}: ${err.msg}`;
        });
        normalizedMessage = validationMessages.join(" | ");
        normalizedDetails = validationMessages;
      }
    } else if (error.message) {
      normalizedMessage = error.message;
      normalizedDetails = error.message;
    }

    const apiError = new ApiError(normalizedMessage, status, normalizedDetails);
    return Promise.reject(apiError);
  },
);

export default apiClient;
