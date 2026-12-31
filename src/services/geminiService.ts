import { CATEGORIES, getCategoryById } from '../constants/categories';
import { findOfflineCardByName, getOfflineCard } from '../data/catalog';
import { getBundledCardImage } from '../data/catalog/localImages';
import { Category, CategoryId, DiscoveryCard, NewDiscoveryCard, WordSeed } from '../types';
import { maskNameInText } from '../utils/text';
import {
  DEFAULT_IMAGE_MODEL,
  DEFAULT_TEXT_MODEL,
  getGeminiApiKey,
  getGeminiProxyUrl,
  isAiConfigured,
} from './configService';
import { buildFallbackImageUrl } from './imageService';
import { fetchEncyclopediaPhoto } from './wikimediaService';

const CHILD_SAFETY_SETTINGS = [
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_LOW_AND_ABOVE' },
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_LOW_AND_ABOVE' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_LOW_AND_ABOVE' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_LOW_AND_ABOVE' },
];

const IMAGE_MODEL_FALLBACKS = [
  DEFAULT_IMAGE_MODEL,
  'gemini-3.1-flash-lite-image',
  'gemini-2.5-flash-image',
];

interface GeminiCandidateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        inlineData?: {
          mimeType?: string;
          data?: string;
        };
      }>;
    };
  }>;
}

const buildEndpoint = async (model: string): Promise<string> => {
  const proxyUrl = await getGeminiProxyUrl();
  if (proxyUrl) {
    return `${proxyUrl}/v1beta/models/${model}:generateContent`;
  }
  const apiKey = await getGeminiApiKey();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
};

const fetchWithBackoff = async (
  url: string,
  payload: Record<string, unknown>,
  retries = 2,
  timeoutMs = 26000,
): Promise<GeminiCandidateResponse> => {
  const delays = [1000, 2500];
  for (let i = 0; i < retries; i++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!response.ok) {
        let errDetail = '';
        try {
          const errJson = (await response.json()) as { error?: { message?: string } };
          errDetail = errJson?.error?.message || '';
        } catch {
          // Ignore non-JSON error body
        }
        const err = new Error(`HTTP ${response.status}${errDetail ? `: ${errDetail}` : ''}`);
        // Don't waste retries on hard client/quota/billing errors
        if (response.status === 400 || response.status === 403 || response.status === 404 || response.status === 429) {
          throw err;
        }
        throw err;
      }
      return (await response.json()) as GeminiCandidateResponse;
    } catch (error) {
      clearTimeout(timeoutId);
      const msg = error instanceof Error ? error.message : '';
      const isNonRetryable =
        msg.includes('HTTP 400') ||
        msg.includes('HTTP 403') ||
        msg.includes('HTTP 404') ||
        msg.includes('HTTP 429');
      if (isNonRetryable || i === retries - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, delays[i] ?? 2000));
    }
  }
  throw new Error('İstek zaman aşımına uğradı.');
};

/**
 * Attempts Gemini native image generation across fallback models.
 * Returns null gracefully when API key is missing, free-tier quota is 0 (HTTP 429),
 * or network is offline, allowing immediate Wikimedia real-photo fallback.
 */
export const generateImageWithGemini = async (
  prompt: string,
): Promise<string | null> => {
  const aiReady = await isAiConfigured();
  if (!aiReady) return null;

  const sanitizedPrompt = `A high quality, vibrant, realistic centered photograph of: ${prompt}. Child-friendly, centered composition, high detail, clean natural background, NO TEXT, NO LETTERS, NO LABELS, NO WATERMARKS.`;
  const models = [...new Set(IMAGE_MODEL_FALLBACKS.filter(Boolean))];

  for (const model of models) {
    try {
      const endpoint = await buildEndpoint(model);
      const payload = {
        contents: [{ parts: [{ text: sanitizedPrompt }] }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
        },
      };

      const res = await fetchWithBackoff(endpoint, payload, 1, 24000);
      const part = res?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (part?.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        return `data:${mime};base64,${part.inlineData.data}`;
      }
    } catch (err) {
      console.warn(
        `Gemini görsel modeli (${model}) kullanılamadı, yedek kaynağa geçiliyor:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return null;
};

/**
 * Resolves the best image for a card in strict offline-first priority:
 * 1. Bundled local image asset (0ms, 100% offline)
 * 2. Real open-license encyclopedia photo from Wikipedia/Wikimedia Commons (fast, free, crisp)
 * 3. Gemini AI image generation (when API key has image billing enabled)
 * 4. Clean fallback placeholder if completely offline without a bundled image
 */
export const resolveCardImage = async (params: {
  categoryId: CategoryId;
  nameTr: string;
  nameEn?: string;
  imagePromptEn?: string;
  preferAiFirst?: boolean;
}): Promise<string> => {
  // 1. If statically bundled offline image exists, ReversibleCard renders it directly (0ms!)
  if (getBundledCardImage(params.categoryId, params.nameTr)) {
    return `bundled://${params.categoryId}/${encodeURIComponent(params.nameTr)}`;
  }

  const prompt =
    params.imagePromptEn ||
    `${params.nameEn || params.nameTr}, high quality educational photograph`;

  if (params.preferAiFirst) {
    const aiImage = await generateImageWithGemini(prompt);
    if (aiImage) return aiImage;
    const wikiPhoto = await fetchEncyclopediaPhoto(params.nameTr, params.nameEn);
    if (wikiPhoto) return wikiPhoto;
  } else {
    // Fast & free real encyclopedia photo first, then Gemini AI if not found
    const wikiPhoto = await fetchEncyclopediaPhoto(params.nameTr, params.nameEn);
    if (wikiPhoto) return wikiPhoto;
    const aiImage = await generateImageWithGemini(prompt);
    if (aiImage) return aiImage;
  }

  return buildFallbackImageUrl(params.nameTr);
};

interface GeneratedCardPayload {
  name_tr: string;
  name_en: string;
  name_ku: string;
  category_id?: string;
  description: string;
  classification_or_origin: string;
  location_or_function: string;
  distinctive_feature: string;
  fascinating_detail: string;
  image_prompt_en: string;
}

export const generateDiscoveryCard = async (
  seed: WordSeed,
  targetCategory: Category,
): Promise<NewDiscoveryCard> => {
  // 1. OFFLINE-FIRST: Check built-in 1,593-card trilingual encyclopedia catalog (0ms!)
  const offlineEntry = getOfflineCard(targetCategory.id, seed.tr);
  if (offlineEntry) {
    const imageUrl = await resolveCardImage({
      categoryId: targetCategory.id,
      nameTr: offlineEntry.tr,
      nameEn: offlineEntry.en,
      imagePromptEn: offlineEntry.image_prompt_en,
      preferAiFirst: false,
    });

    return {
      name: offlineEntry.tr,
      name_en: seed.en || offlineEntry.en,
      name_ku: seed.ku || offlineEntry.ku,
      description: offlineEntry.description,
      classification_or_origin: offlineEntry.classification_or_origin,
      location_or_function: offlineEntry.location_or_function,
      distinctive_feature: offlineEntry.distinctive_feature,
      fascinating_detail: offlineEntry.fascinating_detail,
      imageUrl,
      category: targetCategory.id,
    };
  }

  // 2. Fallback to Gemini AI for user-added custom words not in the built-in catalog
  let generatedData: GeneratedCardPayload;

  try {
    const endpoint = await buildEndpoint(DEFAULT_TEXT_MODEL);
    const systemPrompt = `Sen çocuklara eğitim veren üç dilli (trilingüal) bir bilim insanı ve çocuk ansiklopedisi uzmanısın.
GÖREV: Aşağıda verilen spesifik konuyu detaylandır. Başka bir şey seçme!
KONU: ${seed.tr}
KATEGORİ: ${targetCategory.name}
ÖNEMLİ KURALLAR:
1. Kullanıcı sadece Türkçe adını (${seed.tr}) verir. Sen İngilizce (name_en) ve Kürtçe/Kurmanci (name_ku) karşılıklarını bulacaksın.
2. Açıklamalar (description, classification_or_origin vb.) kesinlikle anlaşılır, Türkçe ve çocuklar için eğitici olacak.
3. "distinctive_feature" ve "fascinating_detail" kısımlarında asla kelimenin kendi ismini ipucu olarak doğrudan yazma.
4. "image_prompt_en": Görsel üretici için İngilizce açıklama: Tamamen net, ortalanmış, gerçekçi fotoğraf. ASLA METİN VEYA YAZI İÇERMEYECEK.`;

    const data = await fetchWithBackoff(endpoint, {
      contents: [
        {
          parts: [
            {
              text: `Bana ${seed.tr} hakkında ansiklopedik bilgileri Türkçe ver (üç dilde karşılıklarıyla birlikte).`,
            },
          ],
        },
      ],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      safetySettings: CHILD_SAFETY_SETTINGS,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.7,
        responseSchema: {
          type: 'OBJECT',
          properties: {
            name_tr: { type: 'STRING' },
            name_en: { type: 'STRING' },
            name_ku: { type: 'STRING' },
            description: { type: 'STRING' },
            classification_or_origin: { type: 'STRING' },
            location_or_function: { type: 'STRING' },
            distinctive_feature: { type: 'STRING' },
            fascinating_detail: { type: 'STRING' },
            image_prompt_en: { type: 'STRING' },
          },
          required: [
            'name_tr',
            'name_en',
            'name_ku',
            'description',
            'classification_or_origin',
            'location_or_function',
            'distinctive_feature',
            'fascinating_detail',
            'image_prompt_en',
          ],
        },
      },
    });

    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!responseText) throw new Error('API yanıt vermedi.');

    generatedData = JSON.parse(responseText) as GeneratedCardPayload;
    generatedData.name_tr = seed.tr;
    if (seed.en) generatedData.name_en = seed.en;
    if (seed.ku) generatedData.name_ku = seed.ku;
  } catch {
    generatedData = {
      name_tr: seed.tr,
      name_en: seed.en || 'Object',
      name_ku: seed.ku || 'Kurdî',
      description: `Bu ${seed.tr.toLocaleLowerCase('tr-TR')}, üç dilli dünyamızın harika bir parçasıdır.`,
      classification_or_origin: targetCategory.name,
      location_or_function: 'Faydalı bir fonksiyona veya harika bir göreve sahiptir.',
      distinctive_feature: 'Kendine has öğretici bir yapısı bulunur.',
      fascinating_detail:
        'Keşfedilmeyi bekleyen bir sürü eğlenceli ve öğretici sır barındırıyor!',
      image_prompt_en: `A realistic photograph of ${seed.en || seed.tr}, clean studio lighting, centered.`,
    };
  }

  const finalImageUrl = await resolveCardImage({
    categoryId: targetCategory.id,
    nameTr: generatedData.name_tr,
    nameEn: generatedData.name_en,
    imagePromptEn: generatedData.image_prompt_en,
    preferAiFirst: false,
  });

  return {
    name: generatedData.name_tr,
    name_en: generatedData.name_en,
    name_ku: generatedData.name_ku,
    description: generatedData.description,
    classification_or_origin: generatedData.classification_or_origin,
    location_or_function: generatedData.location_or_function,
    distinctive_feature: generatedData.distinctive_feature,
    fascinating_detail: generatedData.fascinating_detail,
    imageUrl: finalImageUrl,
    category: targetCategory.id,
  };
};

export const generateCustomCardData = async (
  targetName: string,
  preferredCategoryId: CategoryId | null = null,
): Promise<NewDiscoveryCard> => {
  // Check built-in offline catalog first so known words resolve instantly even offline!
  const matchedOffline = preferredCategoryId
    ? getOfflineCard(preferredCategoryId, targetName)
      ? {
          categoryId: preferredCategoryId,
          entry: getOfflineCard(preferredCategoryId, targetName)!,
        }
      : findOfflineCardByName(targetName)
    : findOfflineCardByName(targetName);

  if (matchedOffline) {
    const { categoryId, entry } = matchedOffline;
    const finalCatId = preferredCategoryId || categoryId;
    const imageUrl = await resolveCardImage({
      categoryId: finalCatId,
      nameTr: entry.tr,
      nameEn: entry.en,
      imagePromptEn: entry.image_prompt_en,
      preferAiFirst: false,
    });
    return {
      name: entry.tr,
      name_en: entry.en,
      name_ku: entry.ku,
      description: entry.description,
      classification_or_origin: entry.classification_or_origin,
      location_or_function: entry.location_or_function,
      distinctive_feature: entry.distinctive_feature,
      fascinating_detail: entry.fascinating_detail,
      imageUrl,
      category: finalCatId,
    };
  }

  const endpoint = await buildEndpoint(DEFAULT_TEXT_MODEL);
  const categoryIds = CATEGORIES.map((c) => c.id).join(', ');

  const systemPrompt = `Sen çocuklara eğitim veren üst düzey bir yapay zeka ansiklopedi asistanısın.
GÖREV: Kullanıcının girdiği "${targetName}" girdisini analiz et ve somut nesneyi, canlıyı veya kavramı tam olarak tespit et.
1. İSİMLENDİRME: Kartın başlığı (name_tr), en bilinen ve yalın Türkçe adıdır. Doğru İngilizce (name_en) ve Kürtçe (name_ku) karşılıklarını ekle.
2. İÇERİK: "distinctive_feature" ve "fascinating_detail" alanlarında nesnenin kendi adını asla geçirme.
3. image_prompt_en: Tamamen ortalanmış, gerçekçi fotoğraf istemi. ASLA METİN İÇERMEZ.
Uygun Kategori listesi: ${categoryIds}.`;

  const data = await fetchWithBackoff(endpoint, {
    contents: [
      { parts: [{ text: `Bana ${targetName} hakkında Türkçe ansiklopedik bilgiler ver.` }] },
    ],
    systemInstruction: { parts: [{ text: systemPrompt }] },
    safetySettings: CHILD_SAFETY_SETTINGS,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.7,
      responseSchema: {
        type: 'OBJECT',
        properties: {
          name_tr: { type: 'STRING' },
          name_en: { type: 'STRING' },
          name_ku: { type: 'STRING' },
          category_id: { type: 'STRING' },
          description: { type: 'STRING' },
          classification_or_origin: { type: 'STRING' },
          location_or_function: { type: 'STRING' },
          distinctive_feature: { type: 'STRING' },
          fascinating_detail: { type: 'STRING' },
          image_prompt_en: { type: 'STRING' },
        },
        required: [
          'name_tr',
          'name_en',
          'name_ku',
          'category_id',
          'description',
          'classification_or_origin',
          'location_or_function',
          'distinctive_feature',
          'fascinating_detail',
          'image_prompt_en',
        ],
      },
    },
  });

  const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!responseText) throw new Error('API boş döndü.');

  const generatedData = JSON.parse(responseText) as GeneratedCardPayload;
  const targetCategory = preferredCategoryId
    ? getCategoryById(preferredCategoryId)
    : getCategoryById(generatedData.category_id);

  const finalImageUrl = await resolveCardImage({
    categoryId: targetCategory.id,
    nameTr: generatedData.name_tr,
    nameEn: generatedData.name_en,
    imagePromptEn: generatedData.image_prompt_en,
    preferAiFirst: true,
  });

  return {
    name: generatedData.name_tr,
    name_en: generatedData.name_en,
    name_ku: generatedData.name_ku || 'Kurdî',
    description: generatedData.description || 'Harika bir bilgi dünyası seni bekliyor!',
    classification_or_origin: generatedData.classification_or_origin || 'Belirtilmemiş',
    location_or_function: generatedData.location_or_function || 'Belirtilmemiş',
    distinctive_feature: generatedData.distinctive_feature || 'Belirtilmemiş',
    fascinating_detail:
      generatedData.fascinating_detail || 'Şaşırtıcı detaylar araştırılıyor...',
    imageUrl: finalImageUrl,
    category: targetCategory.id,
  };
};

export const getOfflineCharacterReply = (
  card: Pick<
    DiscoveryCard,
    'name' | 'location_or_function' | 'distinctive_feature' | 'fascinating_detail'
  >,
  question: string,
): string => {
  const q = question.toLocaleLowerCase('tr-TR');
  if (q.includes('katkı') || q.includes('doğa')) {
    return `Merhaba küçük kaşif! Benim en önemli görevim şu: ${card.location_or_function} 🌟`;
  }
  if (q.includes('sır') || q.includes('gizli')) {
    return `Sana çok özel bir sırrımı fısıldayayım: ${card.fascinating_detail} ✨`;
  }
  return `Merakını hiç kaybetme! Beni tanımak için şunu unutma: ${card.distinctive_feature} 😊`;
};

export const askCharacterQuestion = async (
  card: Pick<
    DiscoveryCard,
    'name' | 'location_or_function' | 'distinctive_feature' | 'fascinating_detail'
  >,
  question: string,
): Promise<string> => {
  const aiReady = await isAiConfigured();
  if (!aiReady) {
    return getOfflineCharacterReply(card, question);
  }

  try {
    const endpoint = await buildEndpoint(DEFAULT_TEXT_MODEL);
    const systemInstruction = `Sen bilgili, sevimli ve çocukların çok sevdiği bir "${card.name}" karakterisin. Bir çocuk sana merakla soru soruyor. Kendi karakterinin samimi diliyle, çocukların ufkunu açacak, eğlenceli, 1-2 cümlelik öğretici ve sıcak bir cevap ver. Sadece Türkçe yanıt ver.`;

    const data = await fetchWithBackoff(endpoint, {
      contents: [{ parts: [{ text: question }] }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
      safetySettings: CHILD_SAFETY_SETTINGS,
    });

    const ansText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (ansText) return ansText.trim();
  } catch {
    // Graceful offline fallback so kids always get a warm educational answer
  }

  return getOfflineCharacterReply(card, question);
};

export const generateBulkCustomWords = async (
  promptText: string,
  categoryId: CategoryId,
): Promise<Required<WordSeed>[]> => {
  const endpoint = await buildEndpoint(DEFAULT_TEXT_MODEL);
  const categoryName = getCategoryById(categoryId).name;

  const systemPrompt = `Sen çocuklara eğitim veren üç dilli (trilingüal) bir sözlük asistanısın. Kullanıcının isteğine uygun kelimeleri bul.
İlgili Kategori: ${categoryName}
Eğer kullanıcı sayı belirtmediyse en fazla 5 kelime, tek kelime istediyse 1 kelime üret.
Tüm kelimeler TR, EN ve KU dillerinde karşılıklarıyla gelmelidir.`;

  const data = await fetchWithBackoff(endpoint, {
    contents: [{ parts: [{ text: promptText }] }],
    systemInstruction: { parts: [{ text: systemPrompt }] },
    safetySettings: CHILD_SAFETY_SETTINGS,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.7,
      responseSchema: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            tr: { type: 'STRING' },
            en: { type: 'STRING' },
            ku: { type: 'STRING' },
          },
          required: ['tr', 'en', 'ku'],
        },
      },
    },
  });

  const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!responseText) throw new Error('API boş döndü.');
  return JSON.parse(responseText) as Required<WordSeed>[];
};

export const buildOfflineRiddle = (targetCard: DiscoveryCard): string => {
  const maskedFeature = maskNameInText(targetCard.distinctive_feature, targetCard);
  const maskedDetail = maskNameInText(targetCard.fascinating_detail, targetCard);
  const maskedLoc = maskNameInText(targetCard.location_or_function, targetCard);

  return `İpucu 1: ${maskedFeature}\nİpucu 2: ${maskedDetail}\nGörevim / Yerim: ${maskedLoc}\n\nBil bakalım ben kimim veya neyim?`;
};

export const generateRiddleText = async (
  targetCard: DiscoveryCard,
): Promise<string> => {
  const aiReady = await isAiConfigured();
  if (!aiReady) {
    return buildOfflineRiddle(targetCard);
  }

  try {
    const endpoint = await buildEndpoint(DEFAULT_TEXT_MODEL);
    const prompt = `Cevabı "${targetCard.name}" olan, çocukların zihnini geliştiren kısa Türkçe bir bilmece yaz. Sadece Türkçe bilmece metnini yaz, cevabı metnin sonunda veya içinde ASLA açıkça yazma!`;

    const data = await fetchWithBackoff(endpoint, {
      contents: [{ parts: [{ text: prompt }] }],
      safetySettings: CHILD_SAFETY_SETTINGS,
    });

    const textAns = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (textAns) return textAns.trim();
  } catch {
    // Seamless offline riddle fallback
  }

  return buildOfflineRiddle(targetCard);
};
