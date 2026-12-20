import { create } from "zustand";
import { apiRequest, ApiError } from "../lib/api";
import type { CompletedTestResult } from "../engine/types";
import { useResultsStore } from "./resultsStore";
import { pickSettingsPayload, useSettingsStore, type SettingsData } from "./settingsStore";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  hasPassword: boolean;
  googleLinked: boolean;
  createdAt: string;
}

interface ServerResultsResponse {
  results: CompletedTestResult[];
  total: number;
  page: number;
  pageSize: number;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  initialized: boolean;
  error: string | null;
  initAuth: () => Promise<void>;
  syncFromServer: () => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUsername: (username: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  saveResultToServer: (result: CompletedTestResult) => Promise<void>;
  saveSettingsToServer: (settings?: SettingsData) => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  loading: false,
  initialized: false,
  error: null,

  clearError: () => set({ error: null }),

  initAuth: async () => {
    if (get().initialized) return;
    set({ loading: true });
    try {
      const data = await apiRequest<{ user: AuthUser }>("/auth/me");
      set({ user: data.user, initialized: true, loading: false, error: null });
      await get().syncFromServer();
    } catch {
      set({ user: null, initialized: true, loading: false });
    }
  },

  syncFromServer: async () => {
    if (!get().user) return;
    try {
      const [settingsRes, resultsRes] = await Promise.allSettled([
        apiRequest<{ settings: Partial<SettingsData> | null }>("/settings"),
        apiRequest<ServerResultsResponse>("/results?page=1&pageSize=100"),
      ]);

      if (settingsRes.status === "fulfilled" && settingsRes.value.settings) {
        useSettingsStore.getState().importJson(
          JSON.stringify({
            ...pickSettingsPayload(useSettingsStore.getState()),
            ...settingsRes.value.settings,
          }),
        );
      }

      if (resultsRes.status === "fulfilled" && Array.isArray(resultsRes.value.results)) {
        useResultsStore.getState().replaceResults(resultsRes.value.results);
      }
    } catch {
      // Non-fatal background sync error
    }
  },

  register: async (username, email, password) => {
    set({ loading: true, error: null });
    try {
      const data = await apiRequest<{ user: AuthUser }>("/auth/register", {
        method: "POST",
        body: { username, email, password },
      });
      set({ user: data.user, loading: false, initialized: true, error: null });
      // Sync current local settings to the newly registered account
      await get().saveSettingsToServer();
      await get().syncFromServer();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Registration failed.";
      set({ loading: false, error: msg });
      throw err;
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const data = await apiRequest<{ user: AuthUser }>("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      set({ user: data.user, loading: false, initialized: true, error: null });
      await get().syncFromServer();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Login failed.";
      set({ loading: false, error: msg });
      throw err;
    }
  },

  loginWithGoogle: async (idToken) => {
    set({ loading: true, error: null });
    try {
      const data = await apiRequest<{ user: AuthUser }>("/auth/google", {
        method: "POST",
        body: { idToken },
      });
      set({ user: data.user, loading: false, initialized: true, error: null });
      await get().syncFromServer();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Google sign-in failed.";
      set({ loading: false, error: msg });
      throw err;
    }
  },

  logout: async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST", skipAuthRefresh: true });
    } catch {
      // Clear local auth state regardless
    } finally {
      set({ user: null, error: null });
    }
  },

  updateUsername: async (username) => {
    set({ loading: true, error: null });
    try {
      const data = await apiRequest<{ user: AuthUser }>("/auth/username", {
        method: "PATCH",
        body: { username },
      });
      set({ user: data.user, loading: false });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not update username.";
      set({ loading: false, error: msg });
      throw err;
    }
  },

  changePassword: async (currentPassword, newPassword) => {
    set({ loading: true, error: null });
    try {
      await apiRequest("/auth/password", {
        method: "PATCH",
        body: { currentPassword, newPassword },
      });
      set({ loading: false });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not update password.";
      set({ loading: false, error: msg });
      throw err;
    }
  },

  deleteAccount: async () => {
    set({ loading: true, error: null });
    try {
      await apiRequest("/auth/account", { method: "DELETE" });
      useResultsStore.getState().clearResults();
      set({ user: null, loading: false, error: null });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not delete account.";
      set({ loading: false, error: msg });
      throw err;
    }
  },

  saveResultToServer: async (result) => {
    if (!get().user || result.failed) return;
    try {
      const saved = await apiRequest<{ result: CompletedTestResult }>("/results", {
        method: "POST",
        body: {
          mode: result.mode,
          duration: result.duration,
          wpm: result.wpm,
          rawWpm: result.rawWpm,
          accuracy: result.accuracy,
          consistency: result.consistency,
          charsCorrect: result.charsCorrect,
          charsIncorrect: result.charsIncorrect,
          charsExtra: result.charsExtra,
          charsMissed: result.charsMissed,
          punctuation: result.punctuation,
          numbers: result.numbers,
          difficulty: result.difficulty,
          samples: result.samples,
          keyTimings: result.keyTimings,
          quoteAuthor: result.quoteAuthor,
        },
      });
      // Replace temporary local ID with authoritative server ID
      const current = useResultsStore.getState().results;
      useResultsStore.getState().replaceResults([
        saved.result,
        ...current.filter((r) => r.id !== result.id && r.id !== saved.result.id),
      ]);
      if (useResultsStore.getState().lastResult?.id === result.id) {
        useResultsStore
          .getState()
          .setLastResult(saved.result, useResultsStore.getState().lastIsPb);
      }
    } catch {
      // Keep local result intact if server sync fails temporarily
    }
  },

  saveSettingsToServer: async (settings) => {
    if (!get().user) return;
    try {
      const payload = settings ?? pickSettingsPayload(useSettingsStore.getState());
      await apiRequest("/settings", {
        method: "PUT",
        body: { settings: payload },
      });
    } catch {
      // Non-fatal background sync error
    }
  },
}));
