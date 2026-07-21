# インターネット公開手順（無料）

GitHub アカウントがある前提で、**Vercel（サイト）+ Turso（データベース）** で公開する手順です。  
スマホのブラウザから `https://….vercel.app` で開けます。PC の電源は不要です。

所要時間の目安: 初回 30〜45 分

---

## 全体の流れ

```
① GitHub にソースを上げる
② Turso でクラウド DB を作る
③ PC から DB にテーブルとデモユーザーを入れる
④ Vercel で GitHub リポジトリをデプロイする
⑤ スマホで URL を開いてログイン確認
```

---

## 準備チェック

| 必要なもの | 確認 |
|-----------|------|
| GitHub アカウント | あり（今回） |
| Node.js（PC） | すでに入っている想定 |
| このプロジェクトのフォルダ | `free-smoking-place` |
| `.env` | **GitHub に上げない**（秘密情報） |

---

## ① GitHub にソースを上げる

### 1-1. ブラウザで空のリポジトリを作る

1. https://github.com/new を開く  
2. ログイン済みであること  
3. 入力例:
   - **Repository name**: `free-smoking-place`
   - **Public**（デモなら Public でOK。Private でも可）
   - **Add a README** などにはチェックを入れない（空で作る）
4. **Create repository** を押す  

作成後に表示される URL を控える（例）:

`https://github.com/あなたのユーザー名/free-smoking-place.git`

### 1-2. PC で Git にコミットして push

PowerShell を開き:

```powershell
cd C:\Users\HAL2k\Documents\dev\free-smoking-place
```

初回だけ（まだ git 初期化済みでも remote が無い場合）:

```powershell
git remote add origin https://github.com/あなたのユーザー名/free-smoking-place.git
```

コミットしてアップロード:

```powershell
git add .
git status
```

`git status` で **`.env` が出ていないこと**を必ず確認（出ていたら絶対に add しない）。

```powershell
git commit -m "Deploy-ready: Free smoking place"
git branch -M main
git push -u origin main
```

ブラウザログインや Personal Access Token を求められたら、GitHub の指示に従う。

成功すると GitHub のリポジトリページにソースが見える。

---

## ② Turso でクラウド DB を作る

ローカルの `prisma/dev.db` は PC の中だけなので、インターネット公開では Turso（SQLite 互換の無料クラウド DB）を使います。

### 2-1. アカウント作成

1. https://turso.tech を開く  
2. **Sign up** → **Continue with GitHub** が簡単  
3. ダッシュボードに入れること

### 2-2. データベース作成（Web）

1. Dashboard で **Create Database**  
2. 名前例: `free-smoking-place`  
3. リージョン: 日本に近いもの（あれば `tokyo` / `osaka`、無ければ近いアジア）  
4. 作成完了まで待つ  

### 2-3. 接続情報を控える

作成した DB を開き、次の 2 つをコピー:

1. **Database URL**  
   例: `libsql://free-smoking-place-xxxx.aws-ap-northeast-1.turso.io`  
2. **Auth Token**（Create Token / Generate token）  
   長い文字列。**誰にも見せない・GitHub に載せない**

メモ帳などに一時保存してOK（あとで `.env.turso` と Vercel に入れる）。

---

## ③ PC から DB にテーブルとユーザーを入れる

### 3-1. 一時用の環境ファイルを作る

プロジェクト直下に `.env.turso` を新規作成（メモ帳でも可）:

```env
DATABASE_URL="libsql://ここにTursoのURL"
DATABASE_AUTH_TOKEN="ここにTursoのトークン"
```

※ `.env.turso` は `.gitignore` で無視されるので GitHub に上がりません。

### 3-2. スキーマ（テーブル）を作成

PowerShell:

```powershell
cd C:\Users\HAL2k\Documents\dev\free-smoking-place
copy .env.turso .env.local.tmp
# dotenv は .env を読むので、一時的に差し替えます
copy .env .env.backup
copy .env.turso .env
npm run db:init
```

`Schema OK` と出れば成功。

### 3-3. デモユーザー投入

```powershell
npm run db:seed:users
```

成功例:

```
OK: maki / 612
OK: ariyoshi / 612
OK: jodai / 612
OK: okawara / 612
```

熊本デモピンも入れる場合（任意）:

```powershell
npm run db:seed
npm run db:seed:kumamoto
```

### 3-4. ローカル用 `.env` を戻す

```powershell
copy .env.backup .env
```

これで PC のローカル開発はまた `file:./prisma/dev.db` のままです。

---

## ④ Vercel でサイトを公開する

### 4-1. Vercel アカウント

1. https://vercel.com/signup  
2. **Continue with GitHub** で GitHub 連携  
3. リポジトリへのアクセス許可を承認

### 4-2. プロジェクトを Import

1. Vercel Dashboard → **Add New…** → **Project**  
2. `free-smoking-place` を選んで **Import**  
3. Framework Preset は **Next.js** のままでOK  
4. **Environment Variables** を開いて、次を **全部** 追加:

| Name | Value | 備考 |
|------|--------|------|
| `DATABASE_URL` | Turso の URL（`libsql://…`） | ②で控えたもの |
| `DATABASE_AUTH_TOKEN` | Turso のトークン | ②で控えたもの |
| `AUTH_SECRET` | 長いランダム文字列 | 下の生成方法を参照 |
| `AUTH_URL` | デプロイ後の URL | 例: `https://free-smoking-place.vercel.app`（後から直しても可） |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Google Maps API キー | ローカル `.env` と同じキーで可 |
| `POINTS_FOR_FREE_SUB` | `100` | そのまま |

**AUTH_SECRET の作り方（PowerShell）:**

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

出た文字列をそのまま貼る。

5. **Deploy** を押す  
6. ビルドが終わるまで待つ（数分）  
7. 成功すると `https://〇〇.vercel.app` のリンクが出る

### 4-3. AUTH_URL を本番 URL に合わせる（重要）

1. Vercel → プロジェクト → **Settings** → **Environment Variables**  
2. `AUTH_URL` を、実際に出た URL に更新  
   例: `https://free-smoking-place-xxxxx.vercel.app`  
3. **Deployments** → 最新の ⋯ → **Redeploy**（環境変数反映のため）

---

## ⑤ スマホで確認

1. スマホのブラウザで Vercel の URL を開く  
2. ログイン画面が出る  
3. 例: ユーザー名 `maki` / パスワード `612`  
4. 地図・投稿・スキャンが動くこと

同じ Wi‑Fi も不要、どこからでもインターネット経由で開けます。

---

## あとからの更新の仕方

PC でコードを直したら:

```powershell
cd C:\Users\HAL2k\Documents\dev\free-smoking-place
git add .
git commit -m "説明メッセージ"
git push
```

Vercel が自動で再デプロイします（GitHub 連携済みの場合）。

---

## よくある失敗

| 症状 | 対処 |
|------|------|
| ビルド失敗（Prisma） | Vercel の環境変数に `DATABASE_URL` / `DATABASE_AUTH_TOKEN` があるか確認 |
| ログインできない | `AUTH_SECRET` と `AUTH_URL` を設定して Redeploy |
| DB エラー / テーブルなし | ③の `npm run db:init` を Turso 向けにやり直す |
| `.env` を push してしまった | GitHub で削除し、Turso トークン・AUTH_SECRET を再発行 |
| 地図が真っ白 | Vercel に `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` があるか、Google の HTTP リファラーに `https://….vercel.app/*` を追加したか確認 |

---

## 料金の目安（無料枠）

- **Vercel Hobby**: 個人デモなら通常無料枠で足りる  
- **Turso**: 無料枠あり（小規模デモ向け）  

商用・大量アクセスになったら有料プラン検討。

---

## Cursor に頼むと楽なところ

次は Cursor のチャットでこう頼むと進めやすいです:

> 「GitHub に push して」  
> 「Turso 用に .env を一時差し替えて db:init と seed:users を実行して」  

（秘密のトークンはチャットに貼らず、自分で `.env.turso` に書くのが安全です）
