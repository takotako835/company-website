/**
 * 結果シート(PDF)の左上に置く、サービスの印と名前(2026年12月10日。筋トレ版・美容版で共用)。
 * 印「中の芯」の右に、名前「中身の、パーソナルジム」(読点は「芯のかけら」)、その下に会社名。
 * 形の決まりは docs/02_design-system.md §2c「印」。画面の側は BrandMark.astro と ServiceName.astro
 */
import { SITE } from '../site';
import { brandMark } from './barbellAnim';

const ORANGE = '#f39800';

/** x は枠の左端、y は印の上端。色は、帯の上の文字と、補足の文字 */
export function drawSheetBrand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  company: string,
  font: string,
  color: string,
  soft: string,
): void {
  const size = 66;
  // 印の升目は、左に 20/120 の空きがある。枠の左端を x にそろえる
  brandMark(ctx, x - (size * 20) / 120, y, size, color);
  const left = x + size * (80 / 120) + 18;
  const nameSize = 24;
  const [head, tail] = SITE.serviceName.split('、');
  ctx.save();
  ctx.font = `700 ${nameSize}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const top = y + 6;
  ctx.fillText(head, left, top);
  const headWidth = ctx.measureText(head).width;
  ctx.fillText(tail, left + headWidth + nameSize * 0.62, top);
  // 読点の「芯のかけら」(ServiceName.astro と同じ形)
  const u = nameSize / 100;
  const sx = left + headWidth;
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.moveTo(sx + 5 * u, top + 52 * u);
  ctx.lineTo(sx + 25 * u, top + 52 * u);
  ctx.lineTo(sx + 42 * u, top + 78 * u);
  ctx.lineTo(sx + 22 * u, top + 78 * u);
  ctx.closePath();
  ctx.fill();
  ctx.font = `400 16px ${font}`;
  ctx.fillStyle = soft;
  ctx.fillText(company, left, top + nameSize + 12);
  ctx.restore();
}
