/**
 * 利用者の文から、メールアドレスと電話番号を伏せる(2026年12月24日。個人の情報は書かない、が禁止事項のため)。
 * 記録する前・AIに渡す前に通す。形で見分けられるものだけ。氏名や会社名は、ここでは見分けられない
 * (ご利用の前の文で断り、AIが返事で言い換える)。
 */
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
/** 0 から始まる10〜11けた(ハイフン・空白・かっこ入りも)と、+81 から始まる番号 */
const PHONE = /(?<![0-9])(?:\+81[-\s]?[1-9]|0)[0-9]{0,4}[-\s(]?[0-9]{1,4}[-\s)]?[0-9]{3,4}(?![0-9])/g;

export const MASK_EMAIL = '(メールアドレスは伏せました)';
export const MASK_PHONE = '(電話番号は伏せました)';

const digits = (s: string): number => s.replace(/[^0-9]/g, '').length;

export function maskPrivate(text: string): string {
  const half = text.replace(/[０-９＠＋－]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  return half
    .replace(EMAIL, MASK_EMAIL)
    .replace(PHONE, (m) => (digits(m) >= 10 && digits(m) <= 12 ? MASK_PHONE : m));
}
