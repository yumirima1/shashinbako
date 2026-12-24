import postgres from 'npm:postgres@3.4.7';
import { argon2id, argon2Verify } from 'npm:hash-wasm@4.12.0';
import { makeApi } from './core.js';

const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`${k} がありません`); return v; };
// 新しい形の鍵があればそれを、なければ従来の service_role を使う（どちらも Supabase が自動で入れる）
const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
const secret = (keys && JSON.parse(keys).default) || env('SUPABASE_SERVICE_ROLE_KEY');

const api = makeApi({
  sql: postgres(env('SUPABASE_DB_URL'), { prepare: false, max: 2, idle_timeout: 20 }),
  storage: { url: `${env('SUPABASE_URL')}/storage/v1`, key: secret },
  pepper: env('PASS_PEPPER'),      // 合言葉に混ぜる鍵。データベースとは別の場所（Secrets）に置く
  origin: Deno.env.get('SITE_ORIGIN') || 'https://yumirima1.github.io', // 写真箱の画面がある所
  setupKey: Deno.env.get('SETUP_KEY'), // 最初の準備の時だけ置く
  argon: { hash: argon2id, verify: argon2Verify },
});
Deno.serve(api);
