/** Reverse geocode lat/lng → Japanese address string. */

function geocodeApiKey(): string | undefined {
  return (
    process.env.GOOGLE_GEOCODING_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    undefined
  );
}

type GeocodeResult = {
  formatted_address?: string;
  address_components?: { long_name: string; short_name: string; types: string[] }[];
};

/**
 * Reverse-geocode using Google Geocoding API (language=ja).
 * Prefers GOOGLE_GEOCODING_API_KEY (server / IP restriction),
 * falls back to NEXT_PUBLIC_GOOGLE_MAPS_API_KEY.
 */
export async function reverseGeocodeAddress(
  lat: number,
  lng: number,
): Promise<string | null> {
  const key = geocodeApiKey();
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
      console.warn("[geocode]", data.status, data.error_message);
      return null;
    }
    const best = data.results?.[0];
    if (!best?.formatted_address) return null;
    return shortenJapaneseAddress(best.formatted_address).slice(0, 200);
  } catch (e) {
    console.warn("[geocode] failed", e);
    return null;
  }
}

/** Drop leading "日本、" / postal noise for cleaner UI. */
export function shortenJapaneseAddress(raw: string): string {
  let s = raw.trim();
  s = s.replace(/^日本[、,]\s*/, "");
  s = s.replace(/^〒\d{3}-?\d{4}\s*/, "");
  return s.trim();
}
