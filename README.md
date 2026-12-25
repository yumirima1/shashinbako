# 写真箱

高校の写真部のための「撮っている最中のお供」。画面はカメラのファインダーで、小さな模型の街を見わたす。街の物を撮ると、その機能が開く。

## 動かし方

ビルドは不要。フォルダを配信するだけで動く（`file://` では動かない）。

```
python3 -m http.server 8000 --directory docs
```

## 中身

- `docs/`：画面。GitHub Pages がこのフォルダだけを配信する
- `supabase/`：テーブルと権限（`migrations/`）、サーバーの処理（`functions/api/`）
- `tools/restore.mjs`：控えを空の Supabase に戻す道具
- `tests/`：手元で試すための一式

`docs/` の中：

| ファイル | 役割 |
|---|---|
| `js/config.js` | 変えやすい決めごと。未決定の「提案」はここで切り替える |
| `js/town/kit.js` | 模型の部品と材料。雪が積もる、雨で濡れる、などの質感 |
| `js/town/snow.js` | 雪の日に屋根や看板へ載せる、厚みのある雪 |
| `js/town/mood.js` | 行事の日だけの空と光、霧、こうもり、凧、吹き流し |
| `js/town/fest.js` | 後から足した行事の飾り |
| `js/town/rain.js` | 雨の日の傘。行事の日は灯りのともる和傘、梅雨は色とりどりの傘 |
| `js/town/tex.js` | れんが、木、瓦などの絵を端末の中で作る |
| `js/town/town.js` | 街の形、看板、街路樹、行事の飾り |
| `js/town/look.js` | 光、空、天気、ピントとぼけ、映り込み |
| `js/town/view.js` | カメラの向き、撮影、サイコロの転がり |
| `js/vendor/` | three.js 0.180.0（MIT。`licenses/three.txt`） |
| `js/moment.js` | いまの季節、時間、福岡市の天気（Open-Meteo）、行事 |
| `js/tilt.js` | スマホの傾き。値は保存も送信もしない |
| `js/recent.js` | 最近撮ったもの。この端末の中だけに置く |
| `js/dice.js` | サイコロ |
| `js/themes.js` | サイコロのお題と、毎週のお題（サーバーも同じものを使う） |
| `js/rooms.js` | 機能ごとの画面 |
| `js/ui.js` | 下から出る紙、知らせ、タグなどの部品 |
| `js/photo.js` | 写真を小さくする、編集する、スマホに保存する（端末の中だけで処理） |
| `js/map.js` | 地図。`map/` のデータを読んで画面で描く。よその配信元には取りに行かない |
| `map/` | 地図のデータ（`tools/map.py` で作る）。道路、水、緑、名前は © OpenStreetMap contributors（ODbL）、建物はほかに Microsoft ML Buildings（ODbL）と doi:10.5281/zenodo.8174931（CC BY 4.0）。Overture Maps 2026-12-16 版から |
| `js/spots.js` | 写真スポット714か所。見本で使い、本番には同じものをデータベースに入れてある |
| `js/guide.js` | 使い方。初めての人への案内と、いつでも開ける「使い方」の中身 |
| `font/`、`css/font.css` | 書体。サイトで使う字だけを切り出したもの。画面に新しい漢字を足したら `python3 tools/fonts.py` で作り直す |
| `js/update.js` `sw.js` | 更新の食い違いを防ぐ。新しい版のファイルが全部そろってから、次に開いた時に切り替える |
| `js/calendar.js` | 大会の締切をカレンダーに入れる形（サーバーと見本で使う） |
| `js/exhibition.js` | 季節の写真展の画面 |
| `js/time.js` | 日本時間の週と締切、季節の箱、日の入り |
| `js/backup.js` | 控えの暗号化と復元 |
| `js/store.js` | 見本か本番かで、データの置き場所を選ぶ |
| `js/store-remote.js` | 本番のデータ置き場。判定はすべてサーバーが行う |
| `js/store-local.js` | 見本用のデータ置き場（この端末の中だけ） |
| `js/sample.js` | 見本の写真、大会、スポット |
| `js/main.js` | 画面の操作をつなぐ |

## 画面を直した時

`docs/` の中を変えたら、コミットの前に `node tools/sw.mjs` を動かす。忘れると、一度開いた端末に新しい画面が届かない（`node tools/sw.mjs --check` で確かめられる）。

## 毎週のお題

月曜0時に替わる。部員が足したお題を古い順に使い、ない週は `js/themes.js` の季節のお題を使う。順番を待てるのは一人3つまで。係は、今週のお題を替えられる。

## 見え方

端末の「動きを減らす」設定に関係なく、いつも街を表示する（動きを減らす設定の端末では、街を止めて表示する）。同じ所の「街の動き」で、傾きやゆれを止められる。重い端末では、絵の細かさを自動で下げる。管理棟の「この端末の見え方」で、動きのないタイルの一覧に替えられる。

## 守りの作り

- データは `hako` という非公開の場所にあり、Supabase の公開用の鍵では読み書きできない。触れるのはサーバーの処理だけ
- 権限、10枚、週に1枚、係の最後の一人は、サーバーとデータベースの両方で判定する
- 合言葉は Argon2id で、データベースの外に置いた鍵も混ぜて保存する。続けて間違えると10分休みになる
- 写真の付帯情報は、端末とサーバーで2回取り除く。写真の置き場所は非公開で、短い時間で切れるリンクで見せる
- サーバーは、写真箱の画面からの頼みだけを受ける。ログインの印は端末の中（localStorage）に置き、サーバーには元に戻せない形でだけ残す。CSP で、よそのスクリプトは動かないようにしている
- 同じ `github.io` の住所に置いたほかのページからは、端末の中の印が読める。信用できないページを同じアカウントの Pages に置かない

## 公開の手順

鍵や合言葉は、リポジトリにも、チャットにも書かない。鍵は別々の長いでたらめな文字にし、パスワード管理に控える。

1. Supabase で写真箱用のプロジェクトを作る（場所は東京）。
2. このフォルダで `npx supabase login`、`npx supabase link --project-ref 番号`、`npx supabase db push` を順に動かす。
3. Supabase の Edge Functions の Secrets に `PASS_PEPPER` と `SETUP_KEY`（16文字以上）を入れ、`npx supabase functions deploy api` を動かす。`PASS_PEPPER` をなくすと、全員が合言葉を決め直すことになる。
4. 別の住所や別のプロジェクトで使う時は、`docs/js/config.js` の `api`、`docs/index.html` の CSP、Secrets の `SITE_ORIGIN` を合わせる。
5. GitHub の Settings → Pages で、Branch を `main`、フォルダを `/docs` にして Save を押す。
6. できた住所の後ろに `#junbi` を付けて開き、準備の鍵、部の合言葉、自分の登録を入れる。
7. 終わったら、Supabase の Secrets から `SETUP_KEY` を消す。

## 続けていく時

- Supabase の無料プランは、7日ほどほとんど使われないと止められることがある。`supabase/awake.sql` を一度流しておくと、サーバーが4時間ごとに自分で今週のお題を読み、休み中も使われている状態を保つ。必ず防げるとは書かれていないので、止まる前に届く Supabase のメールには気をつける。止まった時は管理画面から再開する。
- 無料プランでは Supabase 側の控えをダウンロードできない。係が管理棟から月に1度ほど控えを取り、控えと鍵を別々の場所に置く。
- 控えから戻す時は、空のプロジェクトで手順1から3まで進めてから `tools/restore.mjs` を使う（使い方はファイルの先頭）。その後、手順6を前と同じニックネームで行う。全員が「再設定」で合言葉を決め直す。

## 手元で試す

空の PostgreSQL に `tests/local.sql` と `supabase/migrations/` を順に流し、`DB_URL` を付けて `tests/run.sh` を起動する。画面は `http://localhost:8200/#junbi`、試験は `node tests/api.mjs` と `node tests/restore.mjs`（それぞれ空のデータベースから）。`tests/local.sql` は中身を消すので、本番では絶対に使わない。

## まだ確かめていないこと

- 本物の Supabase でのログインと写真の保存（手元では、写真置き場は代わりの物で試した）
- iPhone の Safari と Android の Chrome の実機
