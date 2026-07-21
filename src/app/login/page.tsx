import Link from "next/link";

type Props = {
  searchParams: Promise<{ error?: string }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const error =
    params.error === "auth"
      ? "ユーザー名またはパスワードが違います"
      : params.error === "empty"
        ? "ユーザー名とパスワードを入力してください"
        : null;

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
      {/* Native form POST — works even if JavaScript fails on phone */}
      <form
        method="post"
        action="/api/login"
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
            fontSize: 24,
            color: "var(--ink)",
            margin: 0,
          }}
        >
          Free smoking place
        </p>
        <h1 style={{ margin: "16px 0 4px", fontSize: 18 }}>ログイン</h1>
        <p style={{ margin: "0 0 16px", fontSize: 12, color: "var(--muted)" }}>
          ユーザー名とパスワードを入力（共通パスワード: 612）
          <br />
          maki / ariyoshi / jodai / okawara
        </p>

        <label style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>
          ユーザー名
          <input
            name="username"
            required
            autoComplete="username"
            placeholder="maki"
            style={{
              display: "block",
              width: "100%",
              marginTop: 6,
              marginBottom: 12,
              padding: "14px 12px",
              fontSize: 16,
              borderRadius: 8,
              border: "1px solid rgba(0,0,0,0.15)",
              background: "#fff",
              boxSizing: "border-box",
            }}
          />
        </label>

        <label style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>
          パスワード
          <input
            name="password"
            type="password"
            required
            defaultValue="612"
            autoComplete="current-password"
            inputMode="numeric"
            style={{
              display: "block",
              width: "100%",
              marginTop: 6,
              padding: "14px 12px",
              fontSize: 16,
              borderRadius: 8,
              border: "1px solid rgba(0,0,0,0.15)",
              background: "#fff",
              boxSizing: "border-box",
            }}
          />
        </label>

        {error && (
          <p style={{ marginTop: 12, color: "#b91c1c", fontSize: 13 }}>{error}</p>
        )}

        <button
          type="submit"
          style={{
            width: "100%",
            marginTop: 16,
            minHeight: 52,
            border: "none",
            borderRadius: 8,
            background: "var(--accent)",
            color: "#fff",
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          マップを開く
        </button>

        <p style={{ marginTop: 12, fontSize: 11, color: "var(--muted)" }}>
          <Link href="/login" style={{ color: "var(--accent)" }}>
            再読み込み
          </Link>
        </p>
      </form>
    </main>
  );
}
