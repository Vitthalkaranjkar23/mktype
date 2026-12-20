import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CompletedTestResult } from "../engine/types";

const MAX_LOCAL_RESULTS = 250;

interface ResultsState {
  results: CompletedTestResult[];
  lastResult: CompletedTestResult | null;
  lastIsPb: boolean;
  addResult: (result: CompletedTestResult, isPb: boolean) => void;
  setLastResult: (result: CompletedTestResult | null, isPb?: boolean) => void;
  replaceResults: (results: CompletedTestResult[]) => void;
  clearResults: () => void;
}

export const useResultsStore = create<ResultsState>()(
  persist(
    (set) => ({
      results: [],
      lastResult: null,
      lastIsPb: false,

      addResult: (result, isPb) =>
        set((state) => ({
          results: [result, ...state.results.filter((r) => r.id !== result.id)].slice(
            0,
            MAX_LOCAL_RESULTS,
          ),
          lastResult: result,
          lastIsPb: isPb,
        })),

      setLastResult: (result, isPb = false) =>
        set({ lastResult: result, lastIsPb: isPb }),

      replaceResults: (results) =>
        set({
          results: [...results]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, MAX_LOCAL_RESULTS),
        }),

      clearResults: () => set({ results: [], lastResult: null, lastIsPb: false }),
    }),
    {
      name: "keyflow-results",
      partialize: (state) => ({ results: state.results }),
    },
  ),
);
