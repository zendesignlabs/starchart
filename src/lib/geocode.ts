export async function geocode(
  location: string
): Promise<{ lat: number; lng: number } | null> {
  if (!location.trim()) return null;

  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json&limit=1`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Starchart/1.0 (contact@starchart.app)" },
  });

  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;

  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
}
