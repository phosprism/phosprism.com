# Phos'Prism Website

[Phos'Prism](https://phosprism.com) の公式サイトです。Astroで静的サイトとして生成し、ニュース、音楽作品、メンバー、イベント、メディア、ショップ、お問い合わせ情報を提供しています。Dreamy Records（解散済み）時代の作品・ニュースも、アーカイブとして同じサイトに残しています。

## サイト内容

- **ABOUT** — サークル紹介・活動方針
- **NEWS** — Markdownで管理するお知らせ。検索・年・カテゴリー絞り込み、ページネーション、シェアボタン
- **MEMBERS** — メンバー一覧と個別プロフィール
- **MUSIC** — 作品一覧、カバーフロー / リスト表示の切り替え
- **EVENTS** — 参加予定・参加済みイベント。終わったイベントは自動で FINISHED になる
- **SHOP** — 取扱ショップ
- **MEDIA** — XFD、MV、壁紙
- **CONTACT** — SSGFormとCloudflare Turnstileを利用したお問い合わせフォーム
- **RSS / Sitemap / Privacy Policy** — フッターから利用可能な補助ページ

## 技術スタック

| 分類             | 使用技術                                                                         |
| ---------------- | -------------------------------------------------------------------------------- |
| フレームワーク   | [Astro](https://astro.build/) 5（静的出力）                                      |
| 言語             | TypeScript / Astro / CSS                                                         |
| コンテンツ管理   | Astro Content Collections（ニュースはMarkdown、イベントはYAML）                  |
| 管理画面         | [Sveltia CMS](https://github.com/sveltia/sveltia-cms)（テスト環境のみ）          |
| アニメーション   | [GSAP](https://gsap.com/)                                                        |
| アイコン         | Font Awesome（サブセットフォント）                                               |
| 画像最適化       | Astro `astro:assets` と sharp（WebP + フォールバック）                           |
| OGP画像          | BudouX（改行位置）と opentype.js（文字の描画）、sharp                            |
| RSS              | `@astrojs/rss`                                                                   |
| テスト環境の認証 | PhosSSO（OpenID Connect）、[oauth4webapi](https://github.com/panva/oauth4webapi) |
| アクセス解析     | Google Analytics 4                                                               |
| テスト環境       | Cloudflare Pages（Pages Functions）                                              |
| 本番環境         | Apache（SSH + rsync）                                                            |
| CI/CD            | GitHub Actions                                                                   |

## ローカル開発

### 必要環境

- Node.js 24 LTS 推奨
- npm

### セットアップ

```bash
npm install
```

短縮URLを手元で発行するときだけ、`.env.example` を `.env` にコピーして値を入れます（`.env` はGitに入りません）。

### コマンド

```bash
# 開発サーバー（http://localhost:4321）
npm run dev

# 本番用の静的ファイルを dist/ に出力
npm run build

# テスト環境用にビルド（管理画面 /admin/ を含む）
DEPLOY_ENV=staging npm run build

# ビルド結果をローカルで確認
npm run preview

# 型チェック
npx astro check

# コード整形 / 整形チェック
npm run format
npm run format:check

# 画像のないPhos'Prismのニュースに、タイトル入りのOGP画像とアイキャッチを設定
npm run ogp:news [-- ファイル名]

# ニュースのシェア用短縮URLを発行して記事に書き込む（.env にAPIキーが必要）
npm run short-url:news [-- ファイル名]
```

`dist/index.html`を直接開くのではなく、`npm run preview`などのWebサーバー経由で確認してください。

## コンテンツと自動生成

### ニュース記事

ニュースは`src/content/news/`以下のMarkdownファイルで管理します。Dreamy Records のアーカイブ記事は`src/content/news/dreamy-records/`に置きます。テスト環境の管理画面からも追加・編集できます。

```yaml
---
title: '新作のお知らせ'
date: 2026-09-25
category: 'RELEASE'
description: 'OGPとRSSに表示する概要です。' # 任意
slug: 'new-release' # 任意
image: '/assets/news/new-release.jpg' # 任意
showImage: true # 任意
redirectTo: 'https://example.com/' # 任意
shortUrl: 'https://nw.pspr.me/xxxxxxx' # 自動（デプロイ時に発行）
---
```

| 項目         | 自動処理                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| 記事URL      | `slug`未指定時はファイル名を使用。例: `post-145.md` → `/news/post-145/`                                            |
| description  | 未指定時は本文の先頭から最大120文字を生成し、meta description・OGP・RSSに使用                                      |
| OGP画像      | `image`未指定のPhos'Prismの記事は、ビルド時にタイトル入りの画像を生成（`showImage: true`ならアイキャッチにも表示） |
| 短縮URL      | デプロイ時にPhos'Prismの記事の短縮URLを発行し、「Xでシェア」「タイトルとURLをコピー」に使用                        |
| ハッシュタグ | Xでシェアするときは `#フォスプリ`、Dreamy Records のアーカイブ記事は `#ドリレコ`                                   |
| RSS          | `npm run build`時に全記事を`/rss`へ自動出力                                                                        |
| 一覧         | 公開日の降順で並べ、10記事ごとにページネーションを生成                                                             |
| 外部リンク   | `redirectTo`を指定すると、一覧・記事のURLの両方から指定URLへ遷移                                                   |

`slug`や`description`を指定した場合は、手動設定が常に優先されます。公開済み記事のファイル名を変更するとURLも変わるため、変更しないでください。

### イベント

イベントは`src/content/events/年/`に1イベント1ファイルのYAMLで管理します（例：`src/content/events/2027/`）。テスト環境の管理画面からも追加・編集できます。

```yaml
title: 第二十三回 博麗神社例大祭
date: 2026-05-04 # 開催日（複数日のイベントは初日）
endDate: 2026-05-05 # 任意。複数日のイベントの最終日
venue: 東京ビッグサイト 東展示棟
city: 東京 # 任意
space: う05ab # 任意。スペース番号
url: https://example.com/ # 任意。イベント名がリンクになる
```

年ごとにまとめて表示し、開催日（`endDate`があれば最終日）の翌日から、日本時間で自動的に FINISHED になります。ビルド時の日付に加えて、表示したときのブラウザの日付でも確かめ直すため、デプロイしなくても日付が過ぎれば表示が切り替わります。

### 管理画面（テスト環境のみ）

テスト環境の`/admin/`に、ニュースとイベントの管理画面（Sveltia CMS、設定は`cms/config.yml`）があります。テスト環境のビルドにだけ含まれ、本番には出ません。

- 管理画面へのログインはGitHubアカウントで行い、このリポジトリに書き込み権限がある人だけが保存できます
- 保存すると`staging`ブランチにコミットされ、テスト環境へ自動でデプロイされます
- 本番への反映は、通常どおり`staging`から`main`へのプルリクエストで行います

### Markdown for Agents

ビルド時に各ページの本文をMarkdown版（`index.md`）としても書き出します。`Accept: text/markdown`を付けたリクエストには、HTMLの代わりにMarkdown版を返します（本番は`.htaccess`、テスト環境は`functions/_middleware.ts`）。

### 旧WordPress記事の移行・転送

WordPress記事はMarkdownへ移行済みです。旧URLから新しいニュース記事へは、次のファイルで転送を管理しています。

- `src/data/legacyRedirects.ts` — Astroの旧URL転送
- `public/_redirects` — 静的ホスティング向け転送ルール
- `scripts/migrate-wordpress.mjs` — WordPress記事移行用スクリプト

### 画像の自動最適化

`public/assets/` に置いた PNG / JPEG / WebP / AVIF は、`npm run build` の直前に
Astro画像最適化用の作業ディレクトリ（`src/assets/`、Git管理外）へ自動同期されます。共通の `OptimizedImage`
コンポーネントを使うページでは、表示幅に合う複数サイズのWebPを生成して優先配信します。

WebPに対応しない古いブラウザには、同じ画像から生成した PNG / JPEG のフォールバックを
`<img>` として返します。画像の追加は `public/assets/` に置くだけで構いません。

## デプロイ

`.github/workflows/deploy.yml` がpushを検知して、ビルドとデプロイを実行します。

| ブランチ  | ビルド環境              | デプロイ先                                       |
| --------- | ----------------------- | ------------------------------------------------ |
| `staging` | `DEPLOY_ENV=staging`    | Cloudflare Pages（`https://test.phosprism.com`） |
| `main`    | `DEPLOY_ENV=production` | 本番サーバー（SSH + rsync）                      |

### 基本フロー

1. `staging`で実装・確認する（管理画面からの投稿も`staging`に入る）
2. GitHub Actionsでテスト環境へのデプロイ成功を確認する
3. `staging`から`main`へのプルリクエストを作り、マージする（`main`へ直接プッシュしない）
4. GitHub Actionsが本番用ビルドを実行し、`dist/`の中身を本番公開ディレクトリへ同期する

### テスト環境のアクセス制限

テスト環境は、Phos'Prism共通のログイン窓口である PhosSSO（Discordアカウントでログインする OpenID Connect プロバイダー）でログインした人だけが見られます。処理は`functions/_middleware.ts`で行い、検索エンジンにも登録されないよう`noindex`を付けます。

### GitHub Secrets / Variables

テスト環境のCloudflare Pagesデプロイには以下を利用します。

- `CLOUDFLARE_API_TOKEN`（Secret）
- `CLOUDFLARE_ACCOUNT_ID`（Secret）
- `CLOUDFLARE_PAGES_PROJECT`（Repository Variable）

本番デプロイには以下を利用します。

- `SSH_HOST`
- `SSH_USER`
- `SSH_PORT`
- `SSH_PRIVATE_KEY`
- `PRODUCTION_PATH`

両方で、ニュースの短縮URLの発行に`URL_SHORTENER_API_KEY`（Secret）を利用します。未登録の場合は短縮URLなしでビルドを続けます。

### Cloudflare Pages の環境変数

テスト環境のログインと管理画面には、Cloudflare Pagesのプロジェクトに以下のSecretを登録します。

- `PHOSSSO_CLIENT_ID` / `PHOSSSO_CLIENT_SECRET` — PhosSSOのクライアント
- `SESSION_SECRET` — ログイン状態の署名用のランダムな文字列
- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` — 管理画面のGitHubログイン（OAuth App）

## アクセス解析

Google アナリティクスのタグを共通レイアウトで読み込んでいます。本番環境のみで有効化され、テスト環境では送信されません。タグIDは`GTM-T9TMRZ4G`です。

## 主な構成

```text
src/
├── components/       # ニュース一覧などの共通コンポーネント
├── content/news/     # Markdownニュース記事（dreamy-records/ はアーカイブ）
├── content/events/   # イベント（年ごとのフォルダにYAML）
├── data/             # レーベル・メンバー情報・旧URL転送データ
├── fonts/            # アイコンのサブセットフォント、OGP画像用フォント
├── layouts/          # 共通ヘッダー、メニュー、フッター、OGP、GA設定
├── pages/            # 各ページとRSSエンドポイント
├── styles/           # グローバルスタイル
└── utils/            # ニュースURL・description、イベント、OGP画像、Markdown版の生成

public/
├── assets/           # ロゴ、画像、音源ジャケット、壁紙など
├── .htaccess         # 本番サーバー（Apache）の設定
└── _redirects        # テスト環境用リダイレクト

cms/                  # 管理画面（テスト環境の /admin/ にだけ含まれる）
functions/            # テスト環境の Pages Functions（ログイン、Markdown版の返却）
scripts/              # 画像の同期、OGP画像・短縮URLの発行、WordPress移行

.github/workflows/
└── deploy.yml        # テスト・本番自動デプロイ
```

## 運用上の注意

SSH鍵、Cloudflare APIトークン、PhosSSOやGitHubのクライアントシークレット、短縮URLのAPIキー、フォーム連携用のシークレットなど、認証情報はリポジトリへ含めません。GitHub Secrets、Cloudflare Pagesの環境変数、または各サービスの管理画面で安全に管理してください。
