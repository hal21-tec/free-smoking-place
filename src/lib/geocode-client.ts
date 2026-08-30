import { shortenJapaneseAddress } from "@/lib/geocode";

/** Browser Geocoder (works with referer-restricted Maps JS key). */
export async function reverseGeocodeClient(
  lat: number,
  lng: number,
): Promise<string | null> {
  if (typeof google === "undefined" || !google.maps?.Geocoder) return null;
  try {
    const geocoder = new google.maps.Geocoder();
    const res = await geocoder.geocode({
      location: { lat, lng },
      language: "ja",
    });
    const formatted = res.results?.[0]?.formatted_address;
    if (!formatted) return null;
    return shortenJapaneseAddress(formatted).slice(0, 200);
  } catch {
    return null;
  }
}
