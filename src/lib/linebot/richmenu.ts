/**
 * トークの下に出るメニュー(LINEの「リッチメニュー」)。2026年12月24日 代表の指示
 * 公式の説明: https://developers.line.biz/en/docs/messaging-api/using-rich-menus/
 *
 * 作り: 管理画面のボタンを押すと、(1) メニューを作る (2) 絵を上げる (3) 全員の既定にする (4) 前のメニューを消す。
 * 絵は public/linebot/richmenu.png(作るのは scripts/linebot/richmenu.py)。押せる場所は、絵の区切りと同じにする。
 *
 * 押したときに送られる文は、どれも決まった文で返す(AIを呼ばない)。だから、AIの返事の回数(40通)に数えない。
 * LINEの月の通数にも、数えられない(返信として返すので)。
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { LineConfig } from './line';
import { COMMANDS, LEFT_WORDS } from './lineMessages';
import { LINKS } from './persona';

/** 絵の大きさ(scripts/linebot/richmenu.py の W・H・TOP と同じ) */
const W = 2500;
const H = 1200;
const TOP = 680;
const COL = W / 5;

/** メニューの名前(利用者には見えない)。絵や押せる場所を変えたら、数字を上げる */
export const MENU_NAME = 'ai-soudan-menu-v2';
const MENU_PREFIX = 'ai-soudan-menu';

const say = (label: string, text: string) => ({ type: 'message', label, text });

/** 押せる場所と、押したときの動き */
const AREAS = [
  { bounds: { x: 0, y: 0, width: W / 2, height: TOP }, action: say('相談を始める', COMMANDS.otherScene) },
  { bounds: { x: W / 2, y: 0, width: W / 2, height: TOP }, action: say('相談を終える', COMMANDS.done) },
  { bounds: { x: 0, y: TOP, width: COL, height: H - TOP }, action: say('残りを見る', LEFT_WORDS[0] ?? '残り') },
  { bounds: { x: COL, y: TOP, width: COL, height: H - TOP }, action: say('これまでの型', COMMANDS.notebook) },
  { bounds: { x: COL * 2, y: TOP, width: COL, height: H - TOP }, action: say('使い方', COMMANDS.howto) },
  { bounds: { x: COL * 3, y: TOP, width: COL, height: H - TOP }, action: say('個別相談', COMMANDS.consult) },
  { bounds: { x: COL * 4, y: TOP, width: COL, height: H - TOP }, action: { type: 'uri', label: 'ホームページ', uri: LINKS.home } },
];

const MENU = {
  size: { width: W, height: H },
  // 最初から開いておく(あることに気づいてもらう)。閉じるのは、下の帯を押す
  selected: true,
  name: MENU_NAME,
  chatBarText: 'メニュー',
  areas: AREAS,
};

async function api(
  line: LineConfig,
  method: 'GET' | 'POST' | 'DELETE',
  url: string,
  body?: unknown,
  raw?: { type: string; bytes: Uint8Array },
): Promise<{ status: number; json: Record<string, unknown> }> {
  try {
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${line.token}`,
        ...(raw ? { 'Content-Type': raw.type } : body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: raw ? new Blob([raw.bytes as BlobPart], { type: raw.type }) : body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json };
  } catch {
    return { status: 0, json: {} };
  }
}

const BASE = 'https://api.line.me/v2/bot';
const DATA = 'https://api-data.line.me/v2/bot';

/** メニューの絵を読む。本番(dist/client)・手元(public)の順に探し、無ければサイトから取る */
async function loadImage(origin: string): Promise<Uint8Array | null> {
  for (const dir of ['dist/client', 'public']) {
    try {
      return new Uint8Array(await readFile(join(process.cwd(), dir, 'linebot/richmenu.png')));
    } catch {
      // 次の場所を見る
    }
  }
  try {
    const res = await fetch(new URL('/linebot/richmenu.png', origin), { signal: AbortSignal.timeout(15000) });
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export interface MenuStatus {
  /** いま、全員に出ているメニューがあるか */
  on: boolean;
  /** それが、いまの版(MENU_NAME)か */
  current: boolean;
}

/** いま出ているメニューを確かめる */
export async function menuStatus(line: LineConfig): Promise<MenuStatus> {
  const now = await api(line, 'GET', `${BASE}/user/all/richmenu`);
  const id = typeof now.json.richMenuId === 'string' ? now.json.richMenuId : '';
  if (now.status !== 200 || !id) return { on: false, current: false };
  const menu = await api(line, 'GET', `${BASE}/richmenu/${id}`);
  return { on: true, current: menu.json.name === MENU_NAME };
}

/** メニューを作って、全員に出す(管理画面のボタン)。結果を、画面に出す短い文で返す */
export async function applyMenu(line: LineConfig, origin: string): Promise<{ ok: boolean; message: string }> {
  const image = await loadImage(origin);
  if (!image) return { ok: false, message: 'メニューの絵が見つかりませんでした(public/linebot/richmenu.png)。' };

  const made = await api(line, 'POST', `${BASE}/richmenu`, MENU);
  const id = typeof made.json.richMenuId === 'string' ? made.json.richMenuId : '';
  if (made.status !== 200 || !id) {
    const why = typeof made.json.message === 'string' ? `・${made.json.message}` : '';
    return { ok: false, message: `メニューを作れませんでした(LINEの返事: ${made.status || 'つながらない'}${why})。` };
  }
  const up = await api(line, 'POST', `${DATA}/richmenu/${id}/content`, undefined, { type: 'image/png', bytes: image });
  if (up.status !== 200) {
    await api(line, 'DELETE', `${BASE}/richmenu/${id}`);
    return { ok: false, message: `メニューの絵を上げられませんでした(LINEの返事: ${up.status || 'つながらない'})。` };
  }
  const set = await api(line, 'POST', `${BASE}/user/all/richmenu/${id}`);
  if (set.status !== 200) {
    await api(line, 'DELETE', `${BASE}/richmenu/${id}`);
    return { ok: false, message: `メニューを、全員に出す設定にできませんでした(LINEの返事: ${set.status || 'つながらない'})。` };
  }
  // 前に作ったメニュー(このプログラムが作ったものだけ)を消す
  const list = await api(line, 'GET', `${BASE}/richmenu/list`);
  const olds = Array.isArray(list.json.richmenus) ? (list.json.richmenus as { richMenuId?: string; name?: string }[]) : [];
  for (const old of olds) {
    if (old.richMenuId && old.richMenuId !== id && (old.name ?? '').startsWith(MENU_PREFIX)) {
      await api(line, 'DELETE', `${BASE}/richmenu/${old.richMenuId}`);
    }
  }
  return { ok: true, message: 'メニューを出しました。LINEのトークを開き直すと、下に出ます(出るまで、1分ほどかかることがあります)。' };
}

/** メニューを外す(全員の既定から外す。作ったメニューも消す) */
export async function removeMenu(line: LineConfig): Promise<{ ok: boolean; message: string }> {
  const off = await api(line, 'DELETE', `${BASE}/user/all/richmenu`);
  const list = await api(line, 'GET', `${BASE}/richmenu/list`);
  const olds = Array.isArray(list.json.richmenus) ? (list.json.richmenus as { richMenuId?: string; name?: string }[]) : [];
  for (const old of olds) {
    if (old.richMenuId && (old.name ?? '').startsWith(MENU_PREFIX)) await api(line, 'DELETE', `${BASE}/richmenu/${old.richMenuId}`);
  }
  return off.status === 200
    ? { ok: true, message: 'メニューを外しました。' }
    : { ok: false, message: `メニューを外せませんでした(LINEの返事: ${off.status || 'つながらない'})。` };
}
