"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  CIGARETTE_BRAND_GROUPS,
  brandLabel,
} from "@/lib/cigarette-brands";
import { isPendingUsername } from "@/lib/auth-users";

export default function OnboardingPage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?callbackUrl=%2Fonboarding");
      return;
    }
    if (status !== "authenticated") return;
    // Stay here until the user picks a real (non-placeholder) username.
    if (
      session?.user?.profileCompleted &&
      !isPendingUsername(session.user.name)
    ) {
      router.replace("/");
      return;
    }
    void fetch("/api/me")
      .then((r) => r.json())
      .then((d) => {
        const n = String(d.user?.name ?? "");
        if (n && !isPendingUsername(n)) setName(n);
        if (d.user?.brand) setBrand(d.user.brand);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, [status, session?.user?.profileCompleted, session?.user?.name, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          brand,
          completeProfile: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "保存に失敗しました");
        return;
      }
      await update();
      router.replace("/");
    } catch {
      setError("通信エラーです。再試行してください");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-sm text-[var(--muted)]">
        読み込み中…
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center bg-[var(--bg)] px-4 py-10">
      <p className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--ink)]">
        プロフィール設定
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
        Googleログインありがとうございます。ほかの人と被らないユーザー名を決めてください（あとからマイページで変更できます）。
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-xs text-[var(--muted)]">
          ユーザー名
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="username"
            maxLength={20}
            className="mt-1 w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2.5 text-base text-[var(--ink)]"
            placeholder="hal_tec"
          />
          <span className="mt-1 block text-[11px] leading-snug">
            半角小文字・先頭は英字・3〜20文字（a-z 0-9 _）。すでに使われている名前は登録できません。
          </span>
        </label>

        <label className="block text-xs text-[var(--muted)]">
          吸っている銘柄
          <select
            required
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2.5 text-base text-[var(--ink)]"
          >
            <option value="" disabled>
              選択してください
            </option>
            {CIGARETTE_BRAND_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {brand ? (
            <span className="mt-1 block text-[11px]">選択中: {brandLabel(brand)}</span>
          ) : null}
        </label>

        {error && <p className="text-sm text-[#b91c1c]">{error}</p>}

        <button
          type="submit"
          disabled={busy || !name.trim() || !brand}
          className="btn-like w-full rounded-md border border-transparent bg-[var(--accent)] py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
        >
          {busy ? "保存中…" : "はじめる"}
        </button>
      </form>
    </main>
  );
}
