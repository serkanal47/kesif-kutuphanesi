const WIKI_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'KesifKutuphanesi/1.0 (iOS Educational App; https://github.com/serkanal47/kesif-kutuphanesi)',
};

const photoCache = new Map<string, string>();

const isUsablePhotoUrl = (url?: string): url is string => {
  if (!url || !url.startsWith('http')) return false;
  const lower = url.toLowerCase();
  if (lower.endsWith('.svg') || lower.includes('.svg/')) return false;
  if (lower.endsWith('.ogv') || lower.endsWith('.webm') || lower.endsWith('.pdf')) return false;
  if (lower.includes('flag_of_') || lower.includes('disambig') || lower.includes('question_book')) {
    return false;
  }
  return true;
};

const upscaleWikimediaThumb = (url: string, targetWidth = 640): string => {
  return url.replace(/\/(\d+)px-([^/]+)$/, `/${targetWidth}px-$2`);
};

const fetchWithTimeout = async (url: string, timeoutMs = 8000): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { headers: WIKI_HEADERS, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const fetchWikipediaSummaryPhoto = async (
  lang: 'tr' | 'en',
  title: string,
): Promise<string | null> => {
  const cleanTitle = title.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  if (!cleanTitle) return null;

  try {
    const encoded = encodeURIComponent(cleanTitle.replace(/\s+/g, '_'));
    const res = await fetchWithTimeout(
      `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      type?: string;
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
    };
    if (data.type === 'disambiguation') return null;
    const thumb = data.thumbnail?.source;
    if (isUsablePhotoUrl(thumb)) {
      return upscaleWikimediaThumb(thumb, 640);
    }
    const orig = data.originalimage?.source;
    if (isUsablePhotoUrl(orig)) {
      return orig;
    }
  } catch {
    // Ignore and try next source
  }
  return null;
};

const fetchWikimediaCommonsSearchPhoto = async (
  query: string,
): Promise<string | null> => {
  const cleanQuery = query.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  if (!cleanQuery) return null;

  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrnamespace: '6',
      gsrlimit: '6',
      gsrsearch: `${cleanQuery} filetype:bitmap`,
      prop: 'imageinfo',
      iiprop: 'url|mime',
      iiurlwidth: '640',
      format: 'json',
      origin: '*',
    });
    const res = await fetchWithTimeout(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              mime?: string;
            }>;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages || {});
    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      if (info.mime && !info.mime.startsWith('image/jpeg') && !info.mime.startsWith('image/png') && !info.mime.startsWith('image/webp')) {
        continue;
      }
      const candidate = info.thumburl || info.url;
      if (isUsablePhotoUrl(candidate)) {
        return candidate;
      }
    }
  } catch {
    // Ignore network failures
  }
  return null;
};

/**
 * Resolves a real, open-license encyclopedia photograph from Wikipedia / Wikimedia Commons.
 * Used as an automatic zero-cost fallback when Gemini Image quota/billing is unavailable
 * or when browsing categories not yet bundled with offline image assets.
 */
export const fetchEncyclopediaPhoto = async (
  nameTr: string,
  nameEn?: string,
): Promise<string | null> => {
  const cacheKey = `${nameTr.toLowerCase()}|${(nameEn || '').toLowerCase()}`;
  const cached = photoCache.get(cacheKey);
  if (cached) return cached;

  // 1. Try English Wikipedia first (highest quality standardized thumbnails), then Turkish Wikipedia
  const attempts: Array<() => Promise<string | null>> = [];
  if (nameEn && nameEn !== 'Object' && nameEn !== 'English') {
    attempts.push(() => fetchWikipediaSummaryPhoto('en', nameEn));
  }
  if (nameTr) {
    attempts.push(() => fetchWikipediaSummaryPhoto('tr', nameTr));
  }
  if (nameEn && nameEn !== 'Object' && nameEn !== 'English') {
    attempts.push(() => fetchWikimediaCommonsSearchPhoto(nameEn));
  } else if (nameTr) {
    attempts.push(() => fetchWikimediaCommonsSearchPhoto(nameTr));
  }

  for (const run of attempts) {
    const found = await run();
    if (found) {
      photoCache.set(cacheKey, found);
      return found;
    }
  }

  return null;
};
