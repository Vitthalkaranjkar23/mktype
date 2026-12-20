import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Trash2 } from "lucide-react";
import { Modal } from "../components/Modal";
import { useAuthStore } from "../stores/authStore";

export function AccountPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const updateUsername = useAuthStore((s) => s.updateUsername);
  const changePassword = useAuthStore((s) => s.changePassword);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);

  const [username, setUsername] = useState(user?.username ?? "");
  const [usernameMsg, setUsernameMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  if (!user) return null;

  const handleUsernameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUsernameMsg(null);
    try {
      await updateUsername(username.trim());
      setUsernameMsg({ type: "ok", text: "Username updated." });
    } catch (err) {
      setUsernameMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update username.",
      });
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setPasswordMsg({ type: "ok", text: "Password changed successfully." });
    } catch (err) {
      setPasswordMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update password.",
      });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const handleDelete = async () => {
    await deleteAccount();
    setDeleteOpen(false);
    navigate("/");
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Account</h1>
          <p className="text-sm text-sub">
            {user.email} • Joined {new Date(user.createdAt).toLocaleDateString()}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-text hover:bg-surface-hover"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Log out</span>
        </button>
      </div>

      {/* Change username */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-text">Change Username</h2>
        <p className="mt-0.5 text-xs text-sub">Displayed on the public leaderboard.</p>

        <form onSubmit={handleUsernameSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            aria-label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="flex-1 rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-bg hover:bg-accent-hover"
          >
            Save
          </button>
        </form>
        {usernameMsg && (
          <p className={`mt-2 text-xs ${usernameMsg.type === "ok" ? "text-accent" : "text-error"}`}>
            {usernameMsg.text}
          </p>
        )}
      </section>

      {/* Change password */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-text">
          {user.hasPassword ? "Change Password" : "Set a Password"}
        </h2>
        <p className="mt-0.5 text-xs text-sub">
          {user.hasPassword
            ? "Use a strong password with uppercase, lowercase, and numbers."
            : "Your account uses Google Sign-In. You can also set a password."}
        </p>

        <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3">
          {user.hasPassword && (
            <input
              type="password"
              placeholder="Current password"
              aria-label="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text focus:border-accent focus:outline-none"
            />
          )}
          <input
            type="password"
            placeholder="New password"
            aria-label="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-bg hover:bg-accent-hover"
          >
            Update Password
          </button>
        </form>
        {passwordMsg && (
          <p className={`mt-2 text-xs ${passwordMsg.type === "ok" ? "text-accent" : "text-error"}`}>
            {passwordMsg.text}
          </p>
        )}
      </section>

      {/* Danger zone */}
      <section className="rounded-2xl border border-error/40 bg-surface p-5">
        <h2 className="text-base font-semibold text-error">Danger Zone</h2>
        <p className="mt-1 text-xs text-sub">
          Permanently delete your account, saved results, settings, and sessions. This cannot be undone.
        </p>
        <button
          type="button"
          onClick={() => {
            setConfirmText("");
            setDeleteOpen(true);
          }}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-error/50 bg-error/10 px-4 py-2 text-sm font-medium text-error hover:bg-error/20"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Delete Account</span>
        </button>
      </section>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Account">
        <div className="space-y-4 text-sm">
          <p className="text-sub">
            Type <strong className="text-text">{user.username}</strong> to permanently delete your account and all data.
          </p>
          <input
            type="text"
            aria-label="Confirm username"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text focus:border-error focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="rounded-lg border border-border px-4 py-2 text-sub hover:text-text"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={confirmText !== user.username}
              onClick={() => void handleDelete()}
              className="rounded-lg bg-error px-4 py-2 font-semibold text-white disabled:opacity-40"
            >
              Permanently Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
