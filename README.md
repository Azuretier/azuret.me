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

## SKYWEFT の配布ファイル検証

紹介ページと `/skyweft/download` が参照する `src/app/skyweft/release.ts` を、GitHub Releases で最後に公開された `skyweft-v*` の正式版と照合します。Node.js 24 で実行でき、依存パッケージのインストールは不要です。

```bash
node --test tests/skyweft-*.test.mjs       # 通信なしでリンクと検証処理をテスト
node scripts/verify-skyweft.mjs           # タグ、ファイル名、バイト数、SHA-256、配布URL
node scripts/verify-skyweft.mjs --full    # 上記の一致後、ZIP本体のサイズとSHA-256も確認
```

GitHub Actions の **Verify SKYWEFT** は、関連する PR と毎週月曜 9:17（日本時間）にメタデータのみを検証します。正式版の公開時と、`main` の `release.ts` またはこのワークフローの変更時は、ZIP もストリームで読み取ります。ファイルの保存や展開は行いません。手動実行では `full` で切り替えられます。

更新時は `skyweft-vX.Y.Z` に `Skyweft-X.Y.Z-Windows-x64.zip` を添付し、ビルド時に確認したバージョン・バイト数・SHA-256 を `release.ts` に反映してください。公開が先の場合、旧版を参照する `main` との不一致で検証は失敗し、設定の更新後に自動で再検証されます。ZIP を差し替えた場合は **Run workflow** から `full` を選び直ちに確認できます。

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
