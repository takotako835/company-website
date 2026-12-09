/**
 * 診断結果を、A4・1枚のPDFにして保存する(ブラウザ内で完結。ライブラリなし)。
 *
 * 日本語フォントをPDFに埋め込むと数MBになるため、結果シートを canvas に描いてJPEG画像にし、
 * その画像1枚だけを載せた最小のPDFを組み立てる(文字は画像なので、選択・検索はできない)。
 * 色はデザイントークン(src/styles/global.css)の値と同じものを使う
 */
import { SKILLS, resultWords, verdict, type DiagResult } from './suhadaDiag';

const W = 1240; // A4 縦・150dpi 相当
const H = 1754;
const M = 96; // 左右の余白
const NAVY = '#2f2a26'; // 上の帯(あたたかい墨色)
const ON_BAND = '#fdf9f3'; // 帯の上の文字
const ON_BAND_SOFT = '#d8cec2'; // 帯の上の補足
const NAVY_MAIN = '#2f2a26'; // あたたかい墨色(文字)
const ACCENT = '#c2571e'; // 文字に使うオレンジ
const PALE = '#f6efe6'; // 砂色の淡い面
const INK = '#1d1d1f';
const MUTED = '#6a625a';
const EDGE = '#d2d2d7';
const SUBTLE = '#f5f5f7';
const ORANGE = '#f39800';
const FONT = '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", Meiryo, sans-serif';

/** 数字に使う表示用書体(LP専用の Anton)。読み込めなければ通常の書体で描く */
const DISPLAY = `"Anton", ${FONT}`;

const NO_HEAD = '、。，．」』）)】〉》?!ー・…:;%';

/** 日本語を1文字ずつ測って折り返す(行頭に句読点・閉じ括弧が来ないようにする) */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const char of text) {
    if (ctx.measureText(line + char).width > maxWidth && line && !NO_HEAD.includes(char)) {
      lines.push(line);
      line = char;
    } else {
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

interface TextStyle {
  size: number;
  weight?: number;
  color?: string;
  lineHeight?: number;
  align?: CanvasTextAlign;
}

/** 文章を描いて、次に書き始める y を返す */
function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  style: TextStyle,
): number {
  const { size, weight = 400, color = INK, lineHeight = 1.7, align = 'left' } = style;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  let cursor = y;
  for (const line of wrap(ctx, value, maxWidth)) {
    ctx.fillText(line, x, cursor);
    cursor += size * lineHeight;
  }
  return cursor;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export interface SheetOptions {
  /** 会社名 */
  company: string;
  /** 診断ページのURL(シートの下に載せる) */
  url: string;
  /** 左上に置くロゴ(読み込み済みの img 要素)。なければ省く */
  logo?: HTMLImageElement | null;
  date?: Date;
}

/** 結果シートを canvas に描く */
export function drawSheet(result: DiagResult, options: SheetOptions): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const inner = W - M * 2;
  const { best, grow, powers, total } = result;
  const words = resultWords(result);
  const date = options.date ?? new Date();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // ===== 上の帯: 題・タイプ名・合計点 =====
  const BAND = 470;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, BAND);
  let logoWidth = 0;
  if (options.logo && options.logo.complete && options.logo.naturalWidth > 0) {
    const logoHeight = 44;
    logoWidth = (options.logo.naturalWidth / options.logo.naturalHeight) * logoHeight;
    try {
      ctx.drawImage(options.logo, M, 52, logoWidth, logoHeight);
      logoWidth += 16;
    } catch {
      logoWidth = 0;
    }
  }
  text(ctx, options.company, M + logoWidth, 62, inner, { size: 22, weight: 700, color: ON_BAND });
  text(ctx, `測定日 ${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`, W - M, 64, inner, {
    size: 20,
    color: ON_BAND_SOFT,
    align: 'right',
  });

  text(ctx, `仕事の素肌力 測定結果|${words.typeLead}`, M, 140, inner, { size: 22, weight: 700, color: ON_BAND_SOFT });
  // タイプ名は、決めた位置で2行に組む(1文字ずつの折り返しに任せると、「タ/イプ」で切れる)
  let y = 184;
  for (const line of words.typeLines) {
    y = text(ctx, line, M, y, inner - 330, { size: 56, weight: 700, color: ON_BAND, lineHeight: 1.3 });
  }
  // たとえの一言。左にオレンジの線を引いて、タイプ名の添え書きだと分かるようにする
  const quip = words.likeLabel ? `${words.likeLabel}、${words.typeQuip}` : words.typeQuip;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(M, y + 12, 4, 30);
  text(ctx, quip, M + 18, y + 10, inner - 18, { size: 22, color: ON_BAND_SOFT, lineHeight: 1.5 });

  // 合計点(右側)
  ctx.font = `400 190px ${DISPLAY}`;
  ctx.fillStyle = ORANGE;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(String(total), W - M - 104, 150);
  text(ctx, '/ 500', W - M, 276, 200, { size: 28, weight: 700, color: ON_BAND_SOFT, align: 'right' });
  text(ctx, verdict(total), M, BAND - 66, inner, { size: 22, color: ON_BAND_SOFT });

  // ===== 5つの力 =====
  y = BAND + 40;
  for (const skill of SKILLS) {
    const power = powers[skill.id];
    const isBest = skill.id === best.id;
    const isGrow = skill.id === grow.id;
    text(ctx, skill.name, M, y, 500, { size: 26, weight: 700 });
    ctx.font = `700 26px ${FONT}`;
    const nameWidth = ctx.measureText(skill.name).width;
    if (isBest || isGrow) {
      const label = isBest ? words.bestLabel : words.growLabel;
      ctx.font = `700 17px ${FONT}`;
      const labelWidth = ctx.measureText(label).width + 24;
      const lx = M + nameWidth + 18;
      roundRect(ctx, lx, y + 3, labelWidth, 30, 4);
      if (isBest) {
        ctx.fillStyle = ORANGE;
        ctx.fill();
      } else {
        ctx.strokeStyle = NAVY_MAIN;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      text(ctx, label, lx + 12, y + 8, 300, { size: 17, weight: 700, color: NAVY_MAIN });
    }
    ctx.font = `400 17px ${FONT}`;
    text(ctx, skill.what, W - M - 90, y + 8, 500, { size: 17, color: MUTED, align: 'right' });
    ctx.font = `400 36px ${DISPLAY}`;
    ctx.fillStyle = NAVY_MAIN;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(String(power), W - M, y - 4);
    roundRect(ctx, M, y + 48, inner, 12, 4);
    ctx.fillStyle = SUBTLE;
    ctx.fill();
    roundRect(ctx, M, y + 48, (inner * power) / 100, 12, 4);
    ctx.fillStyle = ORANGE;
    ctx.fill();
    y += 92;
  }

  // ===== よいところ / 伸ばすところ(2段組) =====
  y += 6;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, y);
  ctx.lineTo(W - M, y);
  ctx.stroke();
  y += 34;

  const gap = 48;
  const col = (inner - gap) / 2;
  const right = M + col + gap;

  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.arc(M + 8, y + 12, 8, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'よいところ', M + 28, y, col, { size: 20, weight: 700, color: MUTED });
  let leftY = text(ctx, words.bestHeading, M, y + 38, col, {
    size: 25,
    weight: 700,
    color: NAVY_MAIN,
    lineHeight: 1.5,
  });
  leftY = text(ctx, words.bestBody, M, leftY + 8, col, { size: 20 });

  text(ctx, '伸ばすところ', right, y, col, { size: 20, weight: 700, color: NAVY_MAIN });
  let rightY = text(ctx, words.growHeading, right, y + 38, col, {
    size: 25,
    weight: 700,
    color: NAVY_MAIN,
    lineHeight: 1.5,
  });
  rightY = text(ctx, words.growBody, right, rightY + 8, col, { size: 20 });
  rightY = text(ctx, `整えると: ${grow.after}`, right, rightY + 8, col, { size: 19, weight: 700, color: NAVY_MAIN });

  // 伸ばし方
  y = Math.max(leftY, rightY) + 22;
  ctx.font = `700 24px ${FONT}`;
  const stepLines = wrap(ctx, grow.step1, inner - 64).length;
  const boxHeight = 60 + stepLines * 24 * 1.7 + 14 + 2 * 36 + 16;
  roundRect(ctx, M, y, inner, boxHeight, 8);
  ctx.fillStyle = PALE;
  ctx.fill();
  text(ctx, '伸ばし方 1 / 3|明日からの一歩', M + 32, y + 22, inner, { size: 18, weight: 700, color: MUTED });
  y = text(ctx, grow.step1, M + 32, y + 56, inner - 64, { size: 24, weight: 700 });
  y += 10;
  text(ctx, `2 / 3 ${grow.next[0]}`, M + 32, y, inner - 64, { size: 20, color: MUTED });
  text(ctx, `3 / 3 ${grow.next[1]}`, M + 32, y + 36, inner - 64, { size: 20, color: MUTED });

  // ===== 下: 案内と注記 =====
  const footTop = H - 150;
  ctx.strokeStyle = EDGE;
  ctx.beginPath();
  ctx.moveTo(M, footTop);
  ctx.lineTo(W - M, footTop);
  ctx.stroke();
  text(ctx, '伸ばし方の2つ目・3つ目は、診断ページからLINEでお届けします。', M, footTop + 22, inner, {
    size: 20,
    weight: 700,
  });
  text(ctx, options.url, M, footTop + 56, inner, { size: 18, color: NAVY_MAIN });
  text(
    ctx,
    '※あなたの回答だけにもとづく目安です。ほかの人との比較や、能力の判定ではありません。5つの力は、当社が講座で扱うポータブルスキルにもとづいています。',
    M,
    footTop + 90,
    inner,
    { size: 16, color: MUTED, lineHeight: 1.6 },
  );

  return canvas;
}

/** JPEG画像1枚を、A4・1ページに貼ったPDFを組み立てる */
export function jpegToPdf(jpeg: Uint8Array, width: number, height: number): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: string | Uint8Array): void => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: string): void => {
    offsets[id] = length;
    push(`${id} 0 obj\n${body}\nendobj\n`);
  };

  push('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    3,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>',
  );
  offsets[4] = length;
  push(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  );
  push(jpeg);
  push('\nendstream\nendobj\n');
  const content = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
  object(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);

  const xref = length;
  push('xref\n0 6\n0000000000 65535 f \n');
  for (let id = 1; id <= 5; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

/** 結果シートのPDFを作る */
export async function buildResultPdf(result: DiagResult, options: SheetOptions): Promise<Blob> {
  try {
    await document.fonts.load('190px "Anton"');
  } catch {
    // 読み込めなくても、通常の書体で作る
  }
  const canvas = drawSheet(result, options);
  const base64 = canvas.toDataURL('image/jpeg', 0.9).split(',')[1] ?? '';
  const binary = atob(base64);
  const jpeg = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) jpeg[i] = binary.charCodeAt(i);
  return jpegToPdf(jpeg, canvas.width, canvas.height);
}
