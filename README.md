# 写真箱

高校の写真部のための「撮っている最中のお供」。画面全体が、切り絵でできた一本の散歩道になっている。

## 動かし方

ビルドは不要。フォルダを配信するだけで動く（`file://` では動かない）。

```
python3 -m http.server 8000 --directory site
```

## 中身

- `site/`：画面。このフォルダだけが配信される
- `functions/api/`：Cloudflare Pages の中継ぎ
- `supabase/`：テーブルと権限（`migrations/`）、サーバーの処理（`functions/api/`）
- `tools/restore.mjs`：控えを空の Supabase に戻す道具
- `tests/`：手元で試すための一式

`site/` の中：

| ファイル | 役割 |
|---|---|
| `js/config.js` | 変えやすい決めごと。未決定の「提案」はここで切り替える |
| `js/season.js` | 四季の色と、季節の移り変わり |
| `js/paper.js` | 紙の切り絵の描き方 |
| `js/buildings.js` | 5つの建物と入口の門 |
| `js/props.js` | 木、花、街灯、ねこ、道案内の小鳥 |
| `js/scene.js` | 奥行き、道、スクロールと歩みの対応 |
| `js/dice.js` | サイコロ |
| `js/themes.js` | サイコロのお題 |
| `js/rooms.js` | 5つの建物の中の画面 |
| `js/ui.js` | 下から出る紙、知らせ、札などの部品 |
| `js/photo.js` | 写真を小さくする、編集する、スマホに保存する（端末の中だけで処理） |
| `js/map.js` `js/map-data.js` | 切り絵の地図。出典は国土地理院「地球地図日本」 |
| `js/spot-candidates.js` | スポットの候補68か所。© OpenStreetMap contributors（ODbL） |
| `js/time.js` | 日本時間の週と締切、季節の箱、日の入り |
| `js/backup.js` | 控えの暗号化と復元 |
| `js/store.js` | 見本か本番かで、データの置き場所を選ぶ |
| `js/store-remote.js` | 本番のデータ置き場。判定はすべてサーバーが行う |
| `js/store-local.js` | 見本用のデータ置き場（この端末の中だけ） |
| `js/sample.js` | 見本の写真、大会、スポット |
| `js/main.js` | 画面の操作をつなぐ |

## 見え方

端末の「動きを減らす」設定に関係なく、いつも散歩道を表示する。管理棟の「この端末の見え方」で、動きのないタイルの一覧に替えられる。

## 守りの作り

- データは `hako` という非公開の場所にあり、Supabase の公開用の鍵では読み書きできない。触れるのはサーバーの処理だけ
- 権限、10枚、週に1枚、係の最後の一人は、サーバーとデータベースの両方で判定する
- 合言葉は Argon2id で、データベースの外に置いた鍵も混ぜて保存する。続けて間違えると10分休みになる
- 写真の付帯情報は、端末とサーバーで2回取り除く。写真の置き場所は非公開で、短い時間で切れるリンクで見せる

## 公開の手順

鍵や合言葉は、リポジトリにも、チャットにも書かない。3つの鍵は `openssl rand -hex 32` などで別々に作り、パスワード管理に控える。

1. Supabase で写真箱用のプロジェクトを作る（場所は東京）。
2. このフォルダで `npx supabase login`、`npx supabase link --project-ref 番号`、`npx supabase db push` を順に動かす。
3. Supabase の Edge Functions の Secrets に `PASS_PEPPER`、`PROXY_KEY`、`SETUP_KEY`（16文字以上）を入れ、`npx supabase functions deploy api` を動かす。`PASS_PEPPER` をなくすと、全員が合言葉を決め直すことになる。
4. `site/js/config.js` の `preview` と `showSeasonSwitch` が `false` になっているか確かめる（`true` は、データを端末の中だけに置く見本用）。
5. Cloudflare の Workers & Pages で、Pages のプロジェクトを GitHub から作る。ビルドコマンドは空、出力フォルダは `site`。
6. Cloudflare の環境変数に、`API_URL`（`https://番号.supabase.co/functions/v1/api`）と、手順3と同じ `PROXY_KEY`（暗号化する方）を入れ、もう一度デプロイする。
7. `https://できた住所/#junbi` を開き、準備の鍵、部の合言葉、自分の登録を入れる。
8. 終わったら、Supabase の Secrets から `SETUP_KEY` を消す。

## 続けていく時

- Supabase の無料プランは、7日ほどほとんど使われないと止められることがある。その時は Supabase の管理画面から再開する。
- 無料プランでは Supabase 側の控えをダウンロードできない。係が管理棟から月に1度ほど控えを取り、控えと鍵を別々の場所に置く。
- 控えから戻す時は、空のプロジェクトで手順1から3まで進めてから `tools/restore.mjs` を使う（使い方はファイルの先頭）。その後、手順7を前と同じニックネームで行う。全員が「再設定」で合言葉を決め直す。

## 手元で試す

空の PostgreSQL に `tests/local.sql` と `supabase/migrations/` を順に流し、`DB_URL` を付けて `tests/run.sh` を起動する。画面は `http://localhost:8200/#junbi`、試験は `node tests/api.mjs` と `node tests/restore.mjs`（それぞれ空のデータベースから）。`tests/local.sql` は中身を消すので、本番では絶対に使わない。

## まだ確かめていないこと

- 本物の Supabase と Cloudflare での動き（手元では、写真置き場は代わりの物で試した）
- iPhone の Safari と Android の Chrome の実機
