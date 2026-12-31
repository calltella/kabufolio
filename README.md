# KabuFolio（カブフォリオ）

日本株・米国株・投資信託（NISA / iDeCo 対応）の最新価格・基準価額チェックとポートフォリオ管理ができる Web アプリケーションです。

- **ライブデモ**: https://kabufolio.cloud.run

## 主な機能

- **マーケット概況バー**: 日経平均・S&P 500・NASDAQ・米ドル/円（`USDJPY=X`）の最新指標を表示
- **保有銘柄管理（`#holdings`）**:
  - **日本株 → 米株 → 投資信託** の順でカテゴリー別グループ表示・小計集計
  - 株式・ETF（株数）および投資信託（保有口数・1万口あたり基準価額）に対応
  - 口座区分（**NISA / iDeCo / 特定 / 一般 / その他**）での分類・フィルター
  - 最新価格と為替レートによる **円（JPY）/ ドル（USD）** 換算の評価額・評価損益・前日比をリアルタイム算出
- **ウォッチリスト（`#watchlist`）**: 1行1銘柄のテーブル形式で日本株・米株（・投資信託）を分けて管理
- **資産配分（`#allocation`）**: 銘柄別ドーナツチャート、カテゴリー別・口座区分別・通貨別比率の可視化
- **株価・投信チャート（`#quote`）**: 日本株（東証）・米国株・公募投資信託（DC / iDeCo向けファンド含む）の検索、5期間インタラクティブチャート、ファンド情報（純資産残高・信託報酬・1年トータルリターン等）表示
- **データ同期**: Google ログイン（Firebase Authentication）および Cloud Firestore によるユーザーごとのデータ永続化

## 技術スタック

- **フロントエンド**: React 18, TypeScript, Vite, Vanilla CSS
- **バックエンド**: Node.js, Express (`server.js`)
- **認証・データベース**: Firebase Authentication (Google Sign-In), Cloud Firestore Enterprise (`firestore.rules`)
- **ホスティング**: Google Cloud Run

## ローカルでの起動方法

```bash
bun install   # または npm install
bun run build # または npm run build
npm start     # http://localhost:8080 で起動
```
