const NOMINATIM_URL =
  process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org/reverse";
const MIN_INTERVAL_MS = 1100;
const CACHE_LIMIT = 500;

const cache = new Map();
let queue = Promise.resolve();
let lastRequestAt = 0;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function cacheKey(lat, lng) {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

async function requestNominatim(lat, lng) {
  const elapsed = Date.now() - lastRequestAt;
  if (elapsed < MIN_INTERVAL_MS) await wait(MIN_INTERVAL_MS - elapsed);
  lastRequestAt = Date.now();

  const url = new URL(NOMINATIM_URL);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("zoom", "18");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("accept-language", "pt-BR");

  const response = await fetch(url, {
    headers: {
      "User-Agent": process.env.NOMINATIM_USER_AGENT || "ParentWatch/1.0 (location reverse geocoding)",
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) throw new Error(`Nominatim respondeu HTTP ${response.status}`);

  const data = await response.json();
  const address = data.address ?? {};
  return {
    address: data.display_name ?? null,
    city: address.city ?? address.town ?? address.village ?? address.municipality ?? address.county ?? null,
  };
}

export function reverseGeocode(lat, lng) {
  const key = cacheKey(lat, lng);
  if (cache.has(key)) return Promise.resolve(cache.get(key));

  const task = queue.then(async () => {
    try {
      const result = await requestNominatim(lat, lng);
      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
      cache.set(key, result);
      return result;
    } catch (error) {
      console.warn("[GEOCODER]", error.message);
      return { address: null, city: null };
    }
  });

  // A falha de uma consulta não deve bloquear a fila inteira.
  queue = task.catch(() => undefined);
  return task;
}
