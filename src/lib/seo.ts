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

/** Area hint from Japanese address (pref + city/ward/gun). */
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
 * City / ward / gun only — never 町・村・丁目 (privacy).
 * Examples:
 *   中央区銀座 → 中央区
 *   横浜市西区高島 → 横浜市西区
 *   横浜市高島 → 横浜市
 *   菊池郡大津町… → 菊池郡
 *   長瀞町… → null
 */
export function extractCityWardGun(rest: string): string | null {
  const s = rest.replace(/^[\s　]+/, "");
  if (!s) return null;

  // 政令市など: ○○市○○区
  const designated = s.match(/^((?:.+?)市)((?:.+?)区)/);
  if (designated) return `${designated[1]}${designated[2]}`;

  // 東京23区など: ○○区
  const ward = s.match(/^((?:.+?)区)/);
  if (ward) return ward[1];

  // ○○市（区なし）
  const city = s.match(/^((?:.+?)市)/);
  if (city) return city[1];

  // ○○郡（町・村は付けない）
  const gun = s.match(/^((?:.+?)郡)/);
  if (gun) return gun[1];

  return null;
}

/**
 * Prefecture + city/ward/gun for UI (e.g. 東京都 / 豊島区).
 * Does not include 町・村 or neighborhood fragments.
 */
export function extractPrefAndLocality(
  address: string | null | undefined,
): { prefecture: string; locality: string } | null {
  if (!address) return null;
  const s = normalizeJaAddress(address);
  const prefM = s.match(PREF_RE);
  if (!prefM?.[1]) return null;
  const prefecture = prefM[1];
  const rest = s.slice(prefecture.length);
  const locality = extractCityWardGun(rest) ?? "";
  return { prefecture, locality };
}

/**
 * Memory card lines:
 * 1) 都道府県
 * 2) 市・区・郡まで（町・村は出さない）
 */
export function memoryPlaceLocationLines(
  address: string | null | undefined,
): { prefecture: string; locality?: string } | null {
  const parsed = extractPrefAndLocality(address);
  if (!parsed) return null;
  return {
    prefecture: parsed.prefecture,
    locality: parsed.locality || undefined,
  };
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
