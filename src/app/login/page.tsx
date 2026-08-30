import { DEMO_MAX_USERS } from "@/lib/auth-users";
import { SITE_NAME } from "@/lib/brand";
import { googleAuthConfigured } from "@/lib/google-auth";

type Props = {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
};

const ERRORS: Record<string, string> = {
  rate: "試行回数が多すぎます。しばらく待ってから再度お試しください",
  full: `登録枠がいっぱいです（上限 ${DEMO_MAX_USERS} 人）`,
  google: "Googleログインに失敗しました。しばらくしてから再度お試しください",
  AccessDenied: "Googleログインが拒否されました",
  Configuration: "Googleログインの設定が不完全です（管理者向け）",
};

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const errorKey = params.error ?? "";
  const error = errorKey ? (ERRORS[errorKey] ?? null) : null;
  const googleOn = googleAuthConfigured();
  const callbackUrl =
    params.callbackUrl &&
    params.callbackUrl.startsWith("/") &&
    !params.callbackUrl.startsWith("//")
      ? params.callbackUrl
      : "/";

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 380,
          background: "var(--panel)",
          borderRadius: 12,
          padding: 20,
          boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
        }}
      >
        <p
          style={{
            fontFamily: "var(--font-display), serif",
            fontSize: 18,
            lineHeight: 1.4,
            color: "var(--ink)",
            margin: 0,
          }}
        >
          {SITE_NAME}
        </p>
        <h1 style={{ margin: "16px 0 4px", fontSize: 18 }}>ログイン</h1>
        <p style={{ margin: "0 0 16px", fontSize: 12, color: "var(--muted)", lineHeight: 1.55 }}>
          地図の閲覧はログイン不要です。マイページ・みんなのメモリー・チェックイン・喫煙所の登録には
          Googleアカウントが必要です。
        </p>

        {!googleOn ? (
          <p style={{ color: "#b91c1c", fontSize: 13 }}>
            Googleログインが未設定です。管理者に連絡してください。
          </p>
        ) : (
          <form method="post" action="/api/google-login">
            <input type="hidden" name="callbackUrl" value={callbackUrl} />

            {error && (
              <p style={{ marginTop: 4, marginBottom: 8, color: "#b91c1c", fontSize: 13 }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn-like"
              style={{
                width: "100%",
                marginTop: 8,
                minHeight: 52,
                border: "1px solid transparent",
                borderRadius: 8,
                background: "var(--accent)",
                color: "#fff",
                fontSize: 16,
                fontWeight: 700,
                boxShadow: "0 1px 2px rgba(0,0,0,0.08)",
              }}
            >
              Googleで続ける
            </button>
          </form>
        )}

        <p style={{ marginTop: 14, fontSize: 12 }}>
          <a href="/" style={{ color: "var(--accent)" }}>
            ← ログインせず地図を見る
          </a>
        </p>
      </div>
    </main>
  );
}
