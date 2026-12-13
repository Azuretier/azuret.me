---
name: aeris-interface
description: AERIS のタイトル、メニュー、HUD、装備試着、調合ホイール、ゲームパッド、スマホ操作、カーソル、画面演出を設計・実装し、WebGL ゲームをブラウザで視覚検証するときに使う。azuret.me の AERIS 専用。
---

# AERIS の画面と操作

`games/aeris` を開く。単独配布版では `src/main.js` と `build.mjs` のあるディレクトリで作業する。初回は Node.js 22 で `npm ci`。実装前に README.md のキーとテスト環境を確認する。

## 画面を仕上げる

- タイトルは `src/screens.js`、`diorama.js`、`front.css`。実際のワールド、装備したキャラクター、星の紋章が主役。ワールド選択カードの絵は `node landscapes.mjs` でゲームから再生成できる。
- メニューの DOM は `src/index.html`、タブと遷移は `main.js` と `screens.js`。紙面の構造は `panel.css`、各メニューは `console.css`、戦闘と調合は `combat.css` を参照する。CSS の結合順は `build.mjs` で確認する。
- 体力・星力は `hud.js`、アクション表示は `tactics.js`、瓶とホイールは `tonics.js`。試着は `fitting.js` と `atelier.js`。試着による装備の変更は確定操作まで保留する。
- 金色は現在の選択と決定、青緑は補足情報に使う。色に加えて形、名称、数値でも状態を示す。ゲーム内ダイアログ、ボタン、既存の SVG 部品を再利用し、狭い画面では主要操作のタップ領域を確保する。
- キーボード、タッチ、`controller.js` の標準ゲームパッドの操作を対応させる。決定・戻る・長押し・切断、復帰時のフォーカスとポインターロックを試す。ホイール操作中は視点を固定し、選択変更でアイテムを消費しない。
- `src/app/aeris/page.tsx` はリポジトリ直下の Next.js ページ。フルスクリーン、サイトへ戻る導線、オフライン保存、招待リンクを維持する。

## 見た目と挙動を確認する

1. `npm run build` 後、`node style-check.mjs wide2 phone short menus` を実行し、生成された `ui-*.jpg` を開く。見切れ、重なり、文字のコントラスト、選択状態を確認する。必要に応じて `small` と `tablet` も使う。
2. `npm run test:layout`、`npm run test:dawn`、`npm run test:cursor` から変更箇所に合った検査を選ぶ。試着は `npm run test:fitting`、シェーダーと復帰は `npm run test:render`。仮想入力と実機の検証は分けて報告する。
3. `npm test` を実行する。リポジトリで公開画面を変えたら `npm run bundle:site` と `npm run verify:site` を実行する。配布 HTML はソースから生成する。招待コードや個人情報を含む画像を公開しない。
