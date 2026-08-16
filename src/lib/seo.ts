import { SITE_NAME } from "@/lib/brand";

/** SEO helpers for place pages (駅 + 喫煙所 style titles). */

export function extractStationHint(
  title: string,
  address: string | null | undefined,
): string | null {
  const fromTitle = title.match(/([^\s　]{1,20}駅)/);
  if (fromTitle?.[1]) return fromTitle[1];
  if (address) {
    const m = address.match(/([^\s　、,]{1,20}駅)/);
    if (m?.[1]) return m[1];
  }
  return null;
}

/** Area hint from Japanese address (pref + city-ish). */
export function extractAreaHint(address: string | null | undefined): string | null {
  if (!address) return null;
  const m = address.match(
    /((?:北海道|(?:東京|大阪|京都)府|(?:..?)[都道府県]))\s*([^\s　0-9\-−]{1,12})/,
  );
  if (m) return `${m[1]}${m[2]}`.replace(/[市区町村]$/, (x) => x);
  return null;
}

export function placeSeoTitle(opts: {
  title: string;
  address?: string | null;
  placeType?: string;
}): string {
  const station = extractStationHint(opts.title, opts.address);
  if (station) {
    return `${station}の喫煙所「${opts.title}」｜${SITE_NAME}`;
  }
  if (opts.placeType === "station") {
    return `${opts.title}｜駅周辺の喫煙所｜${SITE_NAME}`;
  }
  const area = extractAreaHint(opts.address);
  if (area) {
    return `${area}の喫煙所「${opts.title}」｜${SITE_NAME}`;
  }
  return `${opts.title}の喫煙所｜${SITE_NAME}`;
}

export function placeSeoDescription(opts: {
  title: string;
  address?: string | null;
  description?: string | null;
}): string {
  const station = extractStationHint(opts.title, opts.address);
  const where = station
    ? `${station}周辺`
    : opts.address
      ? opts.address
      : "地図上";
  const extra = opts.description?.trim();
  const base = `${opts.title}は${where}の無料喫煙所です。位置・チェックイン情報は「${SITE_NAME}」で確認できます。`;
  return extra ? `${base} ${extra.slice(0, 80)}` : base;
}
