# Free smoking place

ユーザー投稿型の喫煙所マップ。広告なし。ポイントが貯まるとサブスク無料。

**インターネット公開:** [DEPLOY.md](./DEPLOY.md)（GitHub → Turso → Vercel）  
公開URL例: https://free-smoking-place.vercel.app

## できること

- 地図で喫煙所表示（評価で色分け：緑=高評価）
- 投稿 / レビュー / いいね / チェックイン
- 上部バナーに demo バージョン・ユーザー・pt・いいね総数・喫煙所総数
- ポイントが閾値（デフォルト100）に達するとサブスク無料

## 無料スタック

| 層 | 技術 |
|---|---|
| フロント / API | Next.js 16（本番は Vercel） |
| DB | ローカル SQLite / 本番 Turso（libsql）+ Prisma 7 |
| 認証 | Auth.js（ユーザー名+パスワード） |
| 地図 | Google Maps JavaScript API（毎月 $200 無料枠） |

## セットアップ

### 1. 依存関係

```bash
npm install
```

### 2. 環境変数

`.env.example` をコピーして `.env` を編集:

```bash
copy .env.example .env
```

`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` に Google Maps のキーを入れる。

**キーの取り方（無料枠）**

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクト作成
2. 「Maps JavaScript API」を有効化
3. 認証情報 → API キーを作成
4. HTTP リファラー制限（推奨）:

```text
http://localhost:3000/*
https://free-smoking-place.vercel.app/*
https://*.vercel.app/*
```

### 3. DB 初期化 + シード

> 注: 一部 Windows 環境では Prisma の migrate エンジンが OS ポリシーでブロックされるため、SQL 初期化スクリプトを使います。

```bash
npm run db:reset
```

デモユーザー（本番 Turso にも投入済み）:

- `maki` / `612`
- `ariyoshi` / `612`
- `jodai` / `612`
- `okawara` / `612`

## 起動（Windows）

ダブルクリック:

- `FreeSmokingPlace.exe` … 開発サーバー起動 + ブラウザを開く
- `start-dev.bat` … 同上（exe が使えないとき）

exe を作り直す場合:

```bash
powershell -ExecutionPolicy Bypass -File launcher/build.ps1
```

### 手動起動

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000)

同じ Wi-Fi 内のスマホから試す場合:

```bash
npm run dev:lan
```

その後 `http://<PCのIP>:3000`（位置情報は HTTPS でないと動かない端末あり → 本番は Vercel の HTTPS を使う）。

## ポイント仕様

| イベント | ポイント | 付与先 |
|---|---|---|
| チェックイン（半径150m） | +1 | チェックインした人 |
| チェックインされた | +50 | 投稿者 |
| いいねされた | +50 | 投稿者 |
| 付近スキャンでヒット | +10 | 投稿者 |
| レビュー獲得 | +2 | 投稿者 |

`POINTS_FOR_FREE_SUB=100` でサブスク無料閾値を変更可能。

## スクリプト

```bash
npm run dev        # 開発サーバー
npm run db:init    # テーブル作成
npm run db:seed    # サンプルデータ
npm run db:reset   # init + seed
npm run db:studio  # Prisma Studio（環境により不可）
```

## 今後

- サブスク課金（Stripe など）の本実装
- 写真アップロード
- 重複喫煙所の統合
- PWA / ネイティブ寄りの位置スキャン UX
