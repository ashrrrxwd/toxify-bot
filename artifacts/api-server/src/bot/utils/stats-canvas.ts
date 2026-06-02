// @ts-ignore - @napi-rs/canvas is externalized in build
import { createCanvas, loadImage, GlobalFonts, type SKRSContext2D } from "@napi-rs/canvas";

// Load system fonts once (API varies by version)
try { (GlobalFonts as any).loadSystemFonts?.(); } catch { /* ok */ }

// ── Color palette ──────────────────────────────────────────────────────────
const C = {
  bg:          "#1e2124",
  bgCard:      "#2f3136",
  bgSection:   "#25282c",
  bgSection2:  "#292b2f",
  divider:     "#40444b",
  green:       "#43b581",
  pink:        "#e91e63",
  blue:        "#5865f2",
  blueLight:   "#7289da",
  textWhite:   "#ffffff",
  textSub:     "#b9bbbe",
  textMuted:   "#72767d",
  badgeCreate: "#5865f2",
  badgeJoin:   "#3ba55d",
  rankBg:      "#292b2f",
};

// ── Types ─────────────────────────────────────────────────────────────────
export interface StatsCardData {
  username: string;
  discriminator: string;
  avatarUrl: string;
  createdAt: Date;
  joinedAt: Date | null;
  msgRank: number;
  voiceRank: number;
  msgDay1: number;
  msgDay7: number;
  msgDay14: number;
  voiceDay1Ms: number;
  voiceDay7Ms: number;
  voiceDay14Ms: number;
  topChannels: { name: string; count: number }[];
  xpLevel: number;
  xpCurrent: number;
  xpNeeded: number;
  msgHistory: number[];
  voiceHistory: number[];
}

// ── Helpers ────────────────────────────────────────────────────────────────
function hex(color: string, alpha: number): string {
  const a = Math.round(alpha * 255).toString(16).padStart(2, "0");
  return color + a;
}

function roundRect(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number): void {
  if (w < 2 * r) r = w / 2;
  if (h < 2 * r) r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function fmtVoice(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h === 0 && m === 0) return "0 hours";
  if (h === 0) return `${m} mins`;
  if (m === 0) return `${h} hour${h !== 1 ? "s" : ""}`;
  return `${h}h ${m}m`;
}

// ── Section label ──────────────────────────────────────────────────────────
function sectionLabel(ctx: SKRSContext2D, x: number, y: number, icon: string, label: string): void {
  ctx.font = "bold 13px 'DejaVu Sans'";
  if (icon) {
    ctx.fillStyle = C.textSub;
    ctx.fillText(icon, x, y);
  }
  ctx.fillStyle = C.textWhite;
  ctx.fillText(label, icon ? x + 22 : x, y);
}

// ── Horizontal stat bar row ────────────────────────────────────────────────
function statBar(
  ctx: SKRSContext2D,
  x: number, y: number,
  label: string, value: number, maxValue: number,
  displayText: string, color: string,
  barWidth = 110, barHeight = 7
): void {
  ctx.font = "bold 12px 'DejaVu Sans'";
  ctx.fillStyle = C.textMuted;
  ctx.fillText(label, x, y);

  const bx = x + 34;

  // Bar bg
  ctx.fillStyle = hex(C.divider, 1);
  roundRect(ctx, bx, y - barHeight + 1, barWidth, barHeight, 4);
  ctx.fill();

  // Bar fill
  const ratio = maxValue > 0 ? Math.min(value / maxValue, 1) : 0;
  const fillW = Math.max(ratio * barWidth, ratio > 0 ? 4 : 0);
  if (fillW > 0) {
    ctx.fillStyle = color;
    roundRect(ctx, bx, y - barHeight + 1, fillW, barHeight, 4);
    ctx.fill();
  }

  ctx.font = "12px 'DejaVu Sans'";
  ctx.fillStyle = C.textSub;
  ctx.fillText(displayText, bx + barWidth + 7, y);
}

// ── Badge (Created On / Joined On) ─────────────────────────────────────────
function badge(ctx: SKRSContext2D, x: number, y: number, title: string, value: string, color: string): void {
  const W = 140, H = 60;

  // Outer card
  ctx.fillStyle = C.bgSection;
  roundRect(ctx, x, y, W, H, 8);
  ctx.fill();

  // Top color accent strip
  ctx.fillStyle = color;
  roundRect(ctx, x, y, W, 4, 4);
  ctx.fill();
  ctx.fillRect(x, y + 2, W, 2); // flatten bottom of strip

  // Title
  ctx.font = "bold 10px 'DejaVu Sans'";
  ctx.fillStyle = color;
  ctx.fillText(title.toUpperCase(), x + 10, y + 22);

  // Value
  ctx.font = "bold 14px 'DejaVu Sans'";
  ctx.fillStyle = C.textWhite;
  ctx.fillText(value, x + 10, y + 45);
}

// ── Rank row ───────────────────────────────────────────────────────────────
function rankRow(ctx: SKRSContext2D, x: number, y: number, label: string, value: string): void {
  const W = 240, H = 34;

  ctx.fillStyle = C.rankBg;
  roundRect(ctx, x, y - 20, W, H, 6);
  ctx.fill();

  ctx.font = "13px 'DejaVu Sans'";
  ctx.fillStyle = C.textSub;
  ctx.fillText(label, x + 12, y);

  ctx.font = "bold 13px 'DejaVu Sans'";
  ctx.fillStyle = C.textWhite;
  const tw = ctx.measureText(value).width;
  ctx.fillText(value, x + W - tw - 12, y);
}

// ── Sparkline chart ────────────────────────────────────────────────────────
function sparkline(
  ctx: SKRSContext2D,
  x: number, y: number, w: number, h: number,
  data: number[], color: string,
  globalMax: number
): void {
  if (data.length < 2 || data.every((v) => v === 0)) return;
  const n = data.length;
  const step = w / (n - 1);
  const max = globalMax > 0 ? globalMax : 1;

  // Area fill
  ctx.beginPath();
  data.forEach((val, i) => {
    const px = x + i * step;
    const py = y + h - (val / max) * (h - 4);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.lineTo(x + (n - 1) * step, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = hex(color, 0.2);
  ctx.fill();

  // Line
  ctx.beginPath();
  data.forEach((val, i) => {
    const px = x + i * step;
    const py = y + h - (val / max) * (h - 4);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ── Main card generator ────────────────────────────────────────────────────
export async function generateStatsCard(d: StatsCardData): Promise<Buffer> {
  const W = 900, H = 440;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // ── Background ─────────────────────────────────────────────────────────
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // ── Header card ────────────────────────────────────────────────────────
  ctx.fillStyle = C.bgCard;
  roundRect(ctx, 0, 0, W, 102, 0);
  ctx.fill();

  // ── Avatar ─────────────────────────────────────────────────────────────
  const AX = 55, AY = 51, AR = 42;
  try {
    const res = await fetch(d.avatarUrl + "?size=128");
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      const img = await loadImage(buf);
      ctx.save();
      ctx.beginPath();
      ctx.arc(AX, AY, AR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, AX - AR, AY - AR, AR * 2, AR * 2);
      ctx.restore();
    }
  } catch { /* skip */ }

  // Avatar ring
  ctx.strokeStyle = C.green;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(AX, AY, AR + 2, 0, Math.PI * 2);
  ctx.stroke();

  // ── Username & tag ─────────────────────────────────────────────────────
  ctx.font = "bold 22px 'DejaVu Sans'";
  ctx.fillStyle = C.textWhite;
  ctx.fillText(d.username, 112, 42);

  // tag (discriminator or just username#tag)
  ctx.font = "13px 'DejaVu Sans'";
  ctx.fillStyle = C.textMuted;
  const tagLine = d.discriminator && d.discriminator !== "0" ? `@${d.username}#${d.discriminator}` : `@${d.username}`;
  ctx.fillText(tagLine, 112, 65);

  // ── Badges ─────────────────────────────────────────────────────────────
  badge(ctx, 580, 17, "Created On", fmtDate(d.createdAt), C.badgeCreate);
  if (d.joinedAt) badge(ctx, 734, 17, "Joined On", fmtDate(d.joinedAt), C.badgeJoin);

  // ── Divider ────────────────────────────────────────────────────────────
  ctx.fillStyle = C.divider;
  ctx.fillRect(0, 102, W, 1);

  // ── MIDDLE SECTION ─────────────────────────────────────────────────────
  // Left: Server Ranks
  const rankY = 125;
  sectionLabel(ctx, 20, rankY, "", "Server Ranks");

  rankRow(ctx, 20, rankY + 35, "Message", d.msgRank > 0 ? `#${d.msgRank}` : "No Data");
  rankRow(ctx, 20, rankY + 73, "Voice", d.voiceRank > 0 ? `#${d.voiceRank}` : "No Data");
  rankRow(ctx, 20, rankY + 111, "Level", `${d.xpLevel}`);

  // Vertical divider
  ctx.fillStyle = C.divider;
  ctx.fillRect(300, 110, 1, 130);

  // Center: Messages
  const msgY = rankY;
  sectionLabel(ctx, 318, msgY, "#", "Messages");
  const maxM = Math.max(d.msgDay1, d.msgDay7, d.msgDay14, 1);
  statBar(ctx, 318, msgY + 32, "1d", d.msgDay1, maxM, `${d.msgDay1} messages`, C.green);
  statBar(ctx, 318, msgY + 58, "7d", d.msgDay7, maxM, `${d.msgDay7} messages`, C.green);
  statBar(ctx, 318, msgY + 84, "14d", d.msgDay14, maxM, `${d.msgDay14} messages`, C.green);

  // Vertical divider
  ctx.fillStyle = C.divider;
  ctx.fillRect(598, 110, 1, 130);

  // Right: Voice Activity
  const voiceY = rankY;
  sectionLabel(ctx, 616, voiceY, "", "Voice Activity");
  const maxV = Math.max(d.voiceDay1Ms, d.voiceDay7Ms, d.voiceDay14Ms, 1);
  statBar(ctx, 616, voiceY + 32, "1d", d.voiceDay1Ms, maxV, fmtVoice(d.voiceDay1Ms), C.pink);
  statBar(ctx, 616, voiceY + 58, "7d", d.voiceDay7Ms, maxV, fmtVoice(d.voiceDay7Ms), C.pink);
  statBar(ctx, 616, voiceY + 84, "14d", d.voiceDay14Ms, maxV, fmtVoice(d.voiceDay14Ms), C.pink);

  // ── Divider ────────────────────────────────────────────────────────────
  ctx.fillStyle = C.divider;
  ctx.fillRect(0, 244, W, 1);

  // ── BOTTOM SECTION ─────────────────────────────────────────────────────
  // Left: Top Channels & XP
  const botY = 258;
  sectionLabel(ctx, 20, botY, "", "Top Channels & XP");

  const channels = d.topChannels.slice(0, 3);
  const maxCh = Math.max(...channels.map((c) => c.count), 1);
  channels.forEach((ch, i) => {
    const ry = botY + 24 + i * 24;
    ctx.font = "13px 'DejaVu Sans'";
    ctx.fillStyle = C.blueLight;
    ctx.fillText(`#${ch.name}`, 20, ry);

    // mini bar
    const bx = 175, bw = 120, bh = 6;
    ctx.fillStyle = hex(C.divider, 1);
    roundRect(ctx, bx, ry - bh + 1, bw, bh, 3);
    ctx.fill();
    const fw = Math.max((ch.count / maxCh) * bw, 3);
    ctx.fillStyle = C.green;
    roundRect(ctx, bx, ry - bh + 1, fw, bh, 3);
    ctx.fill();

    ctx.font = "11px 'DejaVu Sans'";
    ctx.fillStyle = C.textMuted;
    ctx.fillText(`${ch.count} msgs`, bx + bw + 6, ry);
  });

  // XP bar below channels
  const xpY = botY + 115;
  ctx.font = "bold 12px 'DejaVu Sans'";
  ctx.fillStyle = C.textSub;
  ctx.fillText(`Level ${d.xpLevel}`, 20, xpY);
  ctx.font = "11px 'DejaVu Sans'";
  ctx.fillStyle = C.textMuted;
  const xpPct = d.xpNeeded > 0 ? Math.floor((d.xpCurrent / d.xpNeeded) * 100) : 100;
  ctx.fillText(`${d.xpCurrent.toLocaleString()} / ${d.xpNeeded.toLocaleString()} XP (${xpPct}%)`, 90, xpY);
  // XP progress bar
  const xpBx = 20, xpBw = 265, xpBh = 8;
  ctx.fillStyle = hex(C.divider, 1);
  roundRect(ctx, xpBx, xpY + 6, xpBw, xpBh, 4);
  ctx.fill();
  const xpFw = Math.max((d.xpCurrent / Math.max(d.xpNeeded, 1)) * xpBw, 4);
  ctx.fillStyle = C.blue;
  roundRect(ctx, xpBx, xpY + 6, xpFw, xpBh, 4);
  ctx.fill();

  // Vertical divider
  ctx.fillStyle = C.divider;
  ctx.fillRect(310, 248, 1, 125);

  // Right: Charts
  const chartAreaX = 325, chartAreaY = 258;
  const chartAreaW = 555, chartAreaH = 115;

  // Chart title + legend
  sectionLabel(ctx, chartAreaX, chartAreaY, "", "Charts");

  // Legend
  ctx.fillStyle = C.green;
  ctx.fillRect(chartAreaX + 115, chartAreaY - 10, 10, 10);
  ctx.font = "11px 'DejaVu Sans'";
  ctx.fillStyle = C.textSub;
  ctx.fillText("Message", chartAreaX + 130, chartAreaY);

  ctx.fillStyle = C.pink;
  ctx.fillRect(chartAreaX + 210, chartAreaY - 10, 10, 10);
  ctx.fillStyle = C.textSub;
  ctx.fillText("Voice", chartAreaX + 225, chartAreaY);

  // Chart background
  ctx.fillStyle = C.bgSection2;
  roundRect(ctx, chartAreaX, chartAreaY + 8, chartAreaW, chartAreaH - 8, 6);
  ctx.fill();

  // Draw sparklines
  const chartPad = 10;
  const cx = chartAreaX + chartPad;
  const cy = chartAreaY + 8 + chartPad;
  const cw = chartAreaW - chartPad * 2;
  const ch = chartAreaH - 8 - chartPad * 2;

  const globalMax = Math.max(...d.msgHistory, ...d.voiceHistory, 1);
  sparkline(ctx, cx, cy, cw, ch, d.msgHistory, C.green, globalMax);
  sparkline(ctx, cx, cy, cw, ch, d.voiceHistory, C.pink, globalMax);

  // X-axis labels (day markers)
  ctx.font = "9px 'DejaVu Sans'";
  ctx.fillStyle = C.textMuted;
  const labelStep = Math.floor(d.msgHistory.length / 4);
  for (let i = 0; i < d.msgHistory.length; i += labelStep) {
    const px = cx + (i / (d.msgHistory.length - 1)) * cw;
    const daysAgo = d.msgHistory.length - 1 - i;
    ctx.fillText(daysAgo === 0 ? "today" : `-${daysAgo}d`, px - 8, cy + ch + 12);
  }

  // ── Footer ─────────────────────────────────────────────────────────────
  ctx.fillStyle = C.divider;
  ctx.fillRect(0, 378, W, 1);

  ctx.font = "12px 'DejaVu Sans'";
  ctx.fillStyle = C.textMuted;
  ctx.fillText("Server Lookback: Last 14 days — Timezone: UTC", 20, 408);

  // Bot name right-aligned
  ctx.fillStyle = C.blue;
  const brandText = "Powered by /toxify";
  const brandW = ctx.measureText(brandText).width;
  ctx.font = "bold 12px 'DejaVu Sans'";
  ctx.fillStyle = C.blueLight;
  ctx.fillText(brandText, W - brandW - 20, 408);

  return canvas.toBuffer("image/png");
}
