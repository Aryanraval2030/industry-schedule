import axios from "axios";

const DEFAULT_API_URL = import.meta.env.DEV
  ? "http://localhost:5000"
  : "https://industry-schedule-5.onrender.com";

export const API_URL = (
  import.meta.env.VITE_API_URL || DEFAULT_API_URL
).replace(/\/+$/, "");
export const TOKEN_STORAGE_KEY = "chat_app_token";

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";
    const isAuthAttempt =
      requestUrl.includes("/api/auth/login") ||
      requestUrl.includes("/api/auth/register") ||
      requestUrl.includes("/api/auth/me");

    if (status === 401 && !isAuthAttempt) {
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
    }

    const message =
      error.response?.data?.message ||
      (error.code === "ERR_NETWORK"
        ? "Cannot reach server. Make sure the backend is running."
        : error.message) ||
      "An unexpected error occurred.";

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.originalError = error;

    return Promise.reject(normalizedError);
  },
);

export default api;
