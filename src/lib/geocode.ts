/** Reverse geocode lat/lng → Japanese address string. */

type GeocodeResult = {
  formatted_address?: string;
  address_components?: { long_name: string; short_name: string; types: string[] }[];
};

/**
 * Server Geocoding key only. Do NOT use NEXT_PUBLIC_GOOGLE_MAPS_API_KEY here —
 * browser referer-restricted keys return REQUEST_DENIED on the server Geocoding API.
 */
function serverGeocodeApiKey(): string | undefined {
  return process.env.GOOGLE_GEOCODING_API_KEY?.trim() || undefined;
}

async function reverseGeocodeGoogle(
  lat: number,
  lng: number,
): Promise<string | null> {
  const key = serverGeocodeApiKey();
  if (!key) return null;

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${lat},${lng}`);
  url.searchParams.set("language", "ja");
  url.searchParams.set("result_type", "street_address|premise|subpremise|route|plus_code");
  url.searchParams.set("key", key);

  try {
    const res = await fetch(url.toString(), { next: { revalidate: 0 } });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status: string;
      results?: GeocodeResult[];
      error_message?: string;
    };
    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
      console.warn("[geocode:google]", data.status, data.error_message);
      return null;
    }
    const best = data.results?.[0];
    if (!best?.formatted_address) return null;
    return shortenJapaneseAddress(best.formatted_address).slice(0, 200);
  } catch (e) {
    console.warn("[geocode:google] failed", e);
    return null;
  }
}

type NominatimReverse = {
  display_name?: string;
  address?: {
    road?: string;
    neighbourhood?: string;
    quarter?: string;
    suburb?: string;
    city_district?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    province?: string;
    postcode?: string;
    country?: string;
    "ISO3166-2-lvl4"?: string;
  };
};

const JP_ISO_PREF: Record<string, string> = {
  "JP-01": "北海道",
  "JP-13": "東京都",
  "JP-27": "大阪府",
  "JP-26": "京都府",
};

/** OpenStreetMap Nominatim fallback (no Google key required). */
async function reverseGeocodeNominatim(
  lat: number,
  lng: number,
): Promise<string | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("format", "json");
  url.searchParams.set("accept-language", "ja");

  try {
    const res = await fetch(url.toString(), {
      next: { revalidate: 0 },
      headers: {
        Accept: "application/json",
        "User-Agent": "free-smoking-place/1.0 (https://free-smoking-place.vercel.app)",
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as NominatimReverse;
    const fromParts = formatNominatimAddress(data);
    if (fromParts) return fromParts.slice(0, 200);
    if (!data.display_name) return null;
    return fromNominatimDisplayName(data.display_name).slice(0, 200);
  } catch (e) {
    console.warn("[geocode:nominatim] failed", e);
    return null;
  }
}

function formatNominatimAddress(data: NominatimReverse): string | null {
  const a = data.address;
  if (!a) return null;

  const iso = a["ISO3166-2-lvl4"];
  let pref =
    a.state ||
    a.province ||
    (iso && JP_ISO_PREF[iso]) ||
    (iso?.startsWith("JP-") ? null : null);

  // Prefer pref token found in display_name when ISO map misses prefectures.
  if (!pref && data.display_name) {
    const m = data.display_name.match(/(北海道|東京都|京都府|大阪府|.+?県)/);
    pref = m?.[1] ?? null;
  }
  if (!pref) return null;

  const city = a.city || a.town || a.village || a.county || "";
  const locality =
    a.quarter || a.neighbourhood || a.suburb || a.city_district || a.road || "";
  return shortenJapaneseAddress(`${pref}${city}${locality}`);
}

/**
 * Nominatim returns "road, …, city, pref, postcode, 日本".
 * Rebuild into a JP-leading string so extractPrefAndLocality works.
 */
function fromNominatimDisplayName(display: string): string {
  const parts = display
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((p) => p !== "日本" && !/^〒?\d{3}-?\d{4}$/.test(p));
  return shortenJapaneseAddress(parts.reverse().join(""));
}

/**
 * Reverse-geocode using Google (optional server key) then Nominatim.
 */
export async function reverseGeocodeAddress(
  lat: number,
  lng: number,
): Promise<string | null> {
  const google = await reverseGeocodeGoogle(lat, lng);
  if (google) return google;
  return reverseGeocodeNominatim(lat, lng);
}

/** Drop leading "日本、" / postal noise for cleaner UI. */
export function shortenJapaneseAddress(raw: string): string {
  let s = raw.trim();
  s = s.replace(/^日本[、,]\s*/, "");
  s = s.replace(/^Japan[、,\s]+/i, "");
  s = s.replace(/^〒\d{3}-?\d{4}\s*/, "");
  return s.trim();
}
