"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "登録に失敗しました");
        return;
      }
      const login = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (login?.error) {
        router.push("/login");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("登録に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-lg bg-[var(--panel)] p-6 shadow-lg"
      >
        <Link
          href="/"
          className="font-[family-name:var(--font-display)] text-2xl text-[var(--ink)]"
        >
          Free smoking place
        </Link>
        <h1 className="mt-4 text-lg font-semibold text-[var(--ink)]">新規登録</h1>
        <p className="mt-1 text-xs text-[var(--muted)]">無料 · 広告なし</p>

        <div className="mt-4 space-y-3">
          <label className="block text-xs text-[var(--muted)]">
            表示名
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="block text-xs text-[var(--muted)]">
            メール
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="block text-xs text-[var(--muted)]">
            パスワード（6文字以上）
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </label>
          {error && <p className="text-xs text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-md bg-[var(--accent)] py-2.5 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy ? "登録中…" : "登録する"}
          </button>
        </div>

        <p className="mt-4 text-center text-xs text-[var(--muted)]">
          すでにアカウントがある？{" "}
          <Link href="/login" className="text-[var(--accent)] underline">
            ログイン
          </Link>
        </p>
      </form>
    </main>
  );
}
