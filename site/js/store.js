import { CONFIG } from './config.js';
// データの置き場所。見本はこの端末の中だけ、本番はサーバー。どちらも同じ名前の関数を持つ
export const store = CONFIG.preview ? await import('./store-local.js') : await import('./store-remote.js');
