import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "./ProtectedRoute";
import { ResultsView } from "./ResultsView";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";
import { TestPage } from "../pages/TestPage";
import { useAuthStore } from "../stores/authStore";
import { useResultsStore } from "../stores/resultsStore";
import { useSettingsStore } from "../stores/settingsStore";
import type { CompletedTestResult } from "../engine/types";

const sampleResult: CompletedTestResult = {
  id: "r-1",
  mode: "time",
  duration: 15,
  wpm: 84,
  rawWpm: 88,
  accuracy: 97.5,
  consistency: 91.2,
  charsCorrect: 105,
  charsIncorrect: 2,
  charsExtra: 0,
  charsMissed: 1,
  punctuation: false,
  numbers: false,
  difficulty: "normal",
  samples: [
    { second: 5, wpm: 80, rawWpm: 85, errors: 1 },
    { second: 10, wpm: 82, rawWpm: 86, errors: 1 },
    { second: 15, wpm: 84, rawWpm: 88, errors: 0 },
  ],
  keyTimings: [
    { key: "a", presses: 10, errors: 1, errorRate: 10, avgLatencyMs: 110 },
    { key: "e", presses: 12, errors: 0, errorRate: 0, avgLatencyMs: 95 },
  ],
  createdAt: new Date().toISOString(),
};

describe("Client components", () => {
  beforeEach(() => {
    localStorage.clear();
    useSettingsStore.getState().resetSettings();
    useResultsStore.getState().clearResults();
    useAuthStore.setState({ user: null, initialized: true, loading: false, error: null });
    vi.restoreAllMocks();
  });

  it("renders typing test flow and responds to typing input", async () => {
    const user = userEvent.setup();
    useSettingsStore.getState().updateTestConfig({ mode: "words", wordCount: 10 });

    render(
      <MemoryRouter>
        <TestPage />
      </MemoryRouter>,
    );

    const input = screen.getByLabelText("Typing input");
    expect(input).toBeInTheDocument();
    expect(screen.getByLabelText("Words progress")).toHaveTextContent("0/10");

    await user.type(input, "hello ");
    await waitFor(() => {
      expect(screen.getByLabelText("Words progress")).toHaveTextContent("1/10");
    });
  });

  it("renders ResultsView with metrics, PB badge, and triggers Next Test", async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(
      <ResultsView
        result={sampleResult}
        isPersonalBest={true}
        onNextTest={onNext}
      />,
    );

    expect(screen.getByRole("region", { name: "Test results" })).toBeInTheDocument();
    expect(screen.getByText("84")).toBeInTheDocument();
    expect(screen.getByText("97.5%")).toBeInTheDocument();
    expect(screen.getByText("PB")).toBeInTheDocument();
    expect(screen.getByText("91.2%")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /next test/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("validates login form and shows error on empty submit", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/enter your email and password/i);
  });

  it("validates register password strength rules", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/username/i), "tester");
    await user.type(screen.getByLabelText(/email/i), "tester@example.com");
    await user.type(screen.getByLabelText(/password/i), "weak");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/at least 8 characters/i);
  });

  it("redirects unauthenticated users from ProtectedRoute to /login", () => {
    render(
      <MemoryRouter initialEntries={["/account"]}>
        <Routes>
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <div>Private Account View</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Destination</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Login Destination")).toBeInTheDocument();
    expect(screen.queryByText("Private Account View")).not.toBeInTheDocument();
  });
});
