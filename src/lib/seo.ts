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
  const parsed = extractPrefAndLocality(address);
  if (!parsed) return null;
  return parsed.locality ? `${parsed.prefecture}${parsed.locality}` : parsed.prefecture;
}

const PREF_RE = /^(北海道|東京都|京都府|大阪府|.+?県)/;

/** Strip country / postal noise so pref parsing can run. */
function normalizeJaAddress(address: string): string {
  return address
    .replace(/^日本[、,\s]+/, "")
    .replace(/^Japan[、,\s]+/i, "")
    .replace(/^〒\d{3}-?\d{4}\s*/, "")
    .trim();
}

/**
 * Prefecture + short place name for UI (e.g. 東京都 / 池袋).
 * Neighborhood is preferred over city; 西池袋 → 池袋.
 */
export function extractPrefAndLocality(
  address: string | null | undefined,
): { prefecture: string; locality: string } | null {
  if (!address) return null;
  const s = normalizeJaAddress(address);
  const prefM = s.match(PREF_RE);
  if (!prefM?.[1]) return null;
  const prefecture = prefM[1];
  const rest = s.slice(prefecture.length).replace(/^[\s　]+/, "");

  const designated = rest.match(/^(.+?市)(.+?区)/);
  let afterAdmin = rest;
  if (designated) {
    afterAdmin = rest.slice(designated[1].length + designated[2].length);
  } else {
    const admin = rest.match(/^(.+?[市区町村])/);
    if (admin) afterAdmin = rest.slice(admin[1].length);
  }

  const townM = afterAdmin.match(/^([^\d０-９0-9\-−‐\s　、,丁目番地号]+)/);
  let locality = (townM?.[1] ?? "").replace(/[市区町村郡]$/, "");
  if (/^[東西南北]/.test(locality) && locality.length >= 3) {
    locality = locality.slice(1);
  }

  if (!locality) {
    if (designated) {
      locality = designated[2].replace(/区$/, "");
    } else {
      const admin = rest.match(/^(.+?[市区町村])/);
      locality = (admin?.[1] ?? "").replace(/[市区町村]$/, "");
    }
  }

  return { prefecture, locality };
}

/**
 * Label for memory cards: pref + locality when parseable,
 * otherwise a short leftover address (never hide a stored address).
 */
export function memoryPlaceLocationLines(
  address: string | null | undefined,
): { prefecture: string; locality?: string } | null {
  const parsed = extractPrefAndLocality(address);
  if (parsed) {
    return {
      prefecture: parsed.prefecture,
      locality: parsed.locality || undefined,
    };
  }
  if (!address?.trim()) return null;
  const s = normalizeJaAddress(address);
  if (!s) return null;
  return { prefecture: s.length > 28 ? `${s.slice(0, 28)}…` : s };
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
