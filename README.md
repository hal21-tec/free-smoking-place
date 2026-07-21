# Free smoking place

ユーザー投稿型の喫煙所マップ。広告なし。ポイントが貯まるとサブスク無料。

**インターネット公開（スマホどこからでも）:** 詳しい手順は [DEPLOY.md](./DEPLOY.md)（GitHub → Turso → Vercel）

## できること（ローカル）

- 地図で喫煙所表示（評価で色分け：緑=高評価）※現状 OpenStreetMap
- 投稿 / レビュー / いいね
- 付近スキャン → ヒットした投稿者にポイント
- ポイントが閾値（デフォルト100）に達するとサブスク無料

## 無料スタック

| 層 | 技術 |
|---|---|
| フロント / API | Next.js 16（本番は Vercel） |
| DB | ローカル SQLite / 本番 Turso（libsql）+ Prisma 7 |
| 認証 | Auth.js（ユーザー名+パスワード） |
| 地図 | Leaflet + OpenStreetMap（無料） |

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
4. （推奨）HTTP リファラーを `http://localhost:3000/*` に制限

### 3. DB 初期化 + シード

> 注: 一部 Windows 環境では Prisma の migrate エンジンが OS ポリシーでブロックされるため、SQL 初期化スクリプトを使います。

```bash
npm run db:reset
```

デモユーザー:

- `demo@ashmap.local` / `password`
- `alice@ashmap.local` / `password`

## 起動（Windows）

ダブルクリック:

- `FreeSmokingPlace.exe` … 開発サーバー起動 + ブラウザを開く
- `start-dev.bat` … 同上（exe が使えないとき）

exe を作り直す場合:

```bash
powershell -ExecutionPolicy Bypass -File launcher/build.ps1
```

### 4. 起動（手動）

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000)

## 身内デモ（スマホからインターネット経由）

PC をサーバーにして、一時公開 URL（HTTPS）を発行します。

1. Google Cloud の API キー制限（HTTP リファラー）に追加:

```text
http://localhost:3000/*
https://*.trycloudflare.com/*
```

2. プロジェクトでダブルクリック:

`demo-public.bat`

（`デモ公開.bat` でも可）

または:

```bash
npm run demo:public
```

3. 表示された `https://xxxx.trycloudflare.com` をスマホで開く（URL はクリップボードにもコピーされます）

4. 終わったらウィンドウで Enter → サーバー停止

注意: デモ中は PC をスリープさせないこと。URL を知っている人は誰でもアクセスできるので、終わったら必ず止めること。

同じ Wi-Fi 内だけならトンネル不要で:

```bash
npm run dev:lan
```

その後、スマホから `http://<PCのIP>:3000` でアクセス（位置情報は HTTPS でないと動かない端末あり → ネット公開デモなら `demo:public` 推奨）。

## ポイント仕様

| イベント | ポイント | 付与先 |
|---|---|---|
| 付近スキャンでヒット | +10 | 投稿者 |
| レビュー獲得 | +2 | 投稿者 |
| いいね獲得 | +1 | 投稿者 |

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
