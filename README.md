# azuret.me - Philosophy Gallery

A personal philosophy gallery built with Next.js 15 and React 19, featuring interactive 3D visualizations, a community comment wall, and profile system backed by SQLite.

思想発表会として構築されたパーソナルサイト。Next.js 15とReact 19を使用し、インタラクティブな3Dビジュアライゼーション、コミュニティコメントウォール、SQLiteによるプロフィールシステムを特徴としています。

## Features / 特徴
- Community comment wall with likes / いいね機能付きコミュニティコメントウォール
- User profile creation and listing / ユーザープロフィール作成・一覧
- Advancement widget showing community level / コミュニティレベルを表示する進捗ウィジェット
- Auto-rotating media slideshow / 自動回転メディアスライドショー
- Dark theme with staggered entrance animations / スタガードアニメーション付きダークテーマ
- Fully responsive layout / 完全レスポンシブレイアウト
- SEO sitemap and Google Analytics integration / SEOサイトマップとGoogle Analytics統合

## Tech Stack / 使用技術

- **Next.js 15** - App Router with React Server Components
- **React 19** - Latest React with enhanced hooks
- **TypeScript 5** - Type-safe development
- **Three.js** + **React Three Fiber** - 3D graphics
- **Tailwind CSS 4** - Utility-first styling via `@theme` directive
- **CSS Modules** - Scoped component styles
- **WebGL / GLSL** - Custom rain shader
- **better-sqlite3** - Embedded database for comments and profiles
- **next-sitemap** - Automatic sitemap and robots.txt generation
- **PostCSS** - CSS processing with autoprefixer

## Project Structure / プロジェクト構成

```
azuret.me/
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root layout with metadata / ルートレイアウト
│   │   ├── page.tsx                # Home page / メインページ
│   │   ├── globals.css             # Global styles and theme / グローバルスタイル
│   │   ├── home.module.css         # Home page styles / ホームページスタイル
│   │   ├── api/
│   │   │   ├── comments/
│   │   │   │   ├── route.ts        # GET/POST comments
│   │   │   │   └── [id]/
│   │   │   │       └── like/
│   │   │   │           └── route.ts # POST like
│   │   │   └── profiles/
│   │   │       └── route.ts        # GET/POST profiles
│   │   ├── links/
│   │   │   ├── page.tsx            # Social links page / リンクページ
│   │   │   ├── layout.tsx
│   │   │   └── links.module.css
│   │   └── profiles/
│   │       ├── page.tsx            # Community profiles / プロフィールページ
│   │       ├── layout.tsx
│   │       └── profiles.module.css
│   ├── components/
│   │   ├── Nav.tsx                 # Navigation with advancement widget
│   │   ├── Nav.module.css
│   │   ├── Footer.tsx              # Footer with resource/social links
│   │   ├── Footer.module.css
│   │   ├── RainCanvas.tsx          # WebGL rain shader effect
│   │   ├── VoxelTerrainCanvas.tsx  # 3D voxel terrain visualization
│   │   └── GoogleAnalytics.tsx     # GA tracking component
│   ├── lib/
│   │   └── db.ts                   # SQLite database utilities
│   └── config/
│       └── siteConfig.ts           # Centralized site configuration
├── public/
│   ├── shaders/
│   │   └── rain.frag               # GLSL fragment shader
│   └── media/                      # Slideshow images
├── next.config.js
├── next-sitemap.config.js
├── postcss.config.mjs
├── tsconfig.json
└── package.json
```

## Pages / ページ

| Route | Description |
|-------|-------------|
| `/` | Home page with hero, about cards, comment wall, and media slideshow |
| `/links` | Social media links (X, GitHub, Discord, azuretier.net) |
| `/profiles` | Community profile creation and listing |

## API Routes / APIルート

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/comments` | GET | Fetch latest 100 comments |
| `/api/comments` | POST | Create a new comment |
| `/api/comments/[id]/like` | POST | Like a comment |
| `/api/profiles` | GET | Fetch latest 200 profiles |
| `/api/profiles` | POST | Create a new profile |

## Database / データベース

Uses SQLite via better-sqlite3, stored at `/data/azuret.db` with WAL mode enabled. Two tables:

- **comments** - id, author, content, likes, created_at
- **profiles** - id, username (unique), display_name, bio, website, created_at

Tables are auto-created on first run.

## Development / 開発

```bash
npm install
npm run dev
```

## SKYWEFT の初期表示テスト

Node.js 24 とインストール済みの Microsoft Edge を使う場合は、開発サーバーを停止して次を実行します。

```bash
npm ci
npx playwright install chromium firefox webkit
npm run test:skyweft
```

テストは本番用ビルドを作り、127.0.0.1 のポート 3417 で起動して終了時に停止します。既存の本番用ビルドを使う場合は、起動済みのサーバーのオリジンを `SKYWEFT_BASE_URL` に設定してください。Linux で共有ライブラリも必要な場合は `npx playwright install --with-deps chromium firefox webkit` を使います。

- Edge 単独で実行するには `npm run test:skyweft -- --project=edge` を使います。
- Edge がない環境では `npm run test:skyweft -- --project=chromium --project=firefox --project=webkit` で実行できます。
- 各ブラウザで6種類の画面サイズを検査します。390px 幅では高さを 844px から 1000px に広げた後も確認します。これは画面サイズの再現で、実機のアドレスバー操作は含みません。

12月23日の修正 `0dc697e` を基準に、JavaScript の読み込みをいったん保留し、初期配置と読み込み中の各フレームを比較します。スクロールバーに使う幅をブラウザごとに実測し、表示領域の幅の変化や主要要素の 1 CSS px を超える移動を検出します。映像を閉じてからダウンロードまでスクロールできることも確認します。外部フォントはシステムフォントで代替し、動画と ZIP は取得しません。

1440×1000 と 390×844 では、共通の基準画像と縦横を約 1/6 に縮小した画面を比較します。OS ごとの文字の描画差を考慮し、色差のしきい値を 0.25、差分の上限を PC で 2.5%、スマホ幅で 5% にしています。失敗時は `npx playwright show-report` で画像、座標、トレースを確認できます。

意図したデザイン変更で基準を更新するときは `npm run test:skyweft -- --project=chromium --update-snapshots=all` を実行し、`tests/skyweft/reference/` の差分を確認してから全ブラウザで再実行します。

## Building for Production / 本番ビルド

```bash
npm run build
npm start
```

## Environment Variables / 環境変数

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_GA_ID` | Google Analytics tracking ID (optional) |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | GA4 measurement ID (optional) |

## Deployment / デプロイ

This site can be deployed to Vercel, Netlify, or any hosting platform that supports Next.js.

このサイトはVercel、Netlify、またはNext.jsをサポートする任意のホスティングプラットフォームにデプロイできます。

## License / ライセンス

MIT
