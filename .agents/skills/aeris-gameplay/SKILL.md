---
name: aeris-gameplay
description: azuret.me の AERIS で職業、素材、装備、武器スペル、ポーション、敵、任務、モード、セーブ、WebRTC 協力プレイを実装・調整・検証するときに使う。対象は games/aeris のゲームロジックと関連する仲介 API。
---

# AERIS のゲーム開発

リポジトリでは `games/aeris`、単独配布版では `build.mjs` があるディレクトリを作業起点にする。Node.js 22 と npm を使い、初回は `npm ci`。操作と進行の仕様は同じ場所の README.md で確認する。

## 変更箇所を絞る

- 装備を追加するときは `src/catalog.js` の職業順・素材順・既存 ID を維持する。セーブの解放状況、試着、アイコン、装備メッシュ、`export-relics.mjs` の対応を点検する。表記は「素材の武器種」。職業制限は装備処理でも検証する。
- 武器の術は `src/spells.js` が発動条件、命中時刻と効果、`hero.js` が行動と再使用時間、`sorcery.js` が描画を担当する。接触フレームを飛び越す低 FPS でも各命中が一度だけ処理されるか確認する。モーション、腕、試着、HUD の消費表示までそろえる。Q の職業技、U の奥義と区別する。
- ポーションの保存値と効果は `elixirs.js`、操作は `tonics.js`。モードごとの所持数、重複使用、共通待ち時間、復活、旧版 JSON の移行を `journey.js` と一緒に確認する。未所有や満タンでの失敗時に在庫を減らさない。
- 地形とルールは `world.js`、`ruins.js`、`caldera.js`、`journey.js` をたどる。戦闘、報酬、ボス、周回は `encounter.js`、`expedition.js`、`wyrm.js`、`trials.js` を起点にする。
- マルチではホスト側で行動を検証する。`party.js`、`sync.js`、`link.js` を通して参加者固有の状態と共同進行を区別する。ゲストのソロ記録は退出後も保持する。通信形式を変える場合は既存接続との互換性を確認し、必要に応じてリポジトリ直下の `src/app/api/aeris/route.ts` とプロトコル番号をそろえる。単独配布版の API は `network/route.ts`。

## 変更を確かめる

1. 関連する `check-*.mjs` に成功例と失敗例を加え、`npm test`、`npm run build` を実行する。
2. 戦闘と消耗品は `npm run test:dawn`、遺跡は `npm run test:expedition`、ボスと生存は `npm run test:adventure`、同期は `npm run test:party` で確認する。ブラウザの用意は README.md を参照する。公開一覧の試験はローカル環境で行う。
3. リポジトリで配布物を変更したら `npm run bundle:site` と `npm run verify:site` を実行し、ルートの `public/art/aeris.html` とソースを同時にレビューする。ステージ用の撮影コードやセッション情報を配布物に混ぜない。
4. 確認したモード、人数、セーブ互換性と未検証の条件を報告する。
