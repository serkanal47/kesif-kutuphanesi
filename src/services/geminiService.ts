import { CATEGORIES, getCategoryById } from '../constants/categories';
import { Category, CategoryId, DiscoveryCard, NewDiscoveryCard, WordSeed } from '../types';
import {
  DEFAULT_IMAGE_MODEL,
  DEFAULT_TEXT_MODEL,
  getGeminiApiKey,
  getGeminiProxyUrl,
} from './configService';
import { buildFallbackImageUrl } from './imageService';

const CHILD_SAFETY_SETTINGS = [
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_LOW_AND_ABOVE' },
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_LOW_AND_ABOVE' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_LOW_AND_ABOVE' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_LOW_AND_ABOVE' },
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
  retries = 3,
  timeoutMs = 28000,
): Promise<GeminiCandidateResponse> => {
  const delays = [1000, 2500, 5000];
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
        throw new Error(`HTTP hatası: ${response.status}`);
      }
      return (await response.json()) as GeminiCandidateResponse;
    } catch (error) {
      clearTimeout(timeoutId);
      if (i === retries - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, delays[i]));
    }
  }
  throw new Error('İstek zaman aşımına uğradı.');
};

export const generateImageWithRetry = async (
  prompt: string,
  fallbackLabel: string,
  maxRetries = 3,
): Promise<string> => {
  const sanitizedPrompt = `A high quality, vibrant, ultra-realistic centered photograph of: ${prompt}. Child-friendly, centered composition, high detail, completely isolated or clean natural background, ABSOLUTELY NO TEXT, NO LETTERS, NO LABELS, NO WATERMARKS.`;

  for (let i = 0; i < maxRetries; i++) {
    try {
      const endpoint = await buildEndpoint(DEFAULT_IMAGE_MODEL);
      const payload = {
        contents: [{ parts: [{ text: sanitizedPrompt }] }],
        safetySettings: CHILD_SAFETY_SETTINGS,
        generationConfig: {
          responseModalities: ['IMAGE'],
          imageConfig: { aspectRatio: '1:1' },
        },
      };

      const res = await fetchWithBackoff(endpoint, payload, 2, 32000);
      const part = res?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (part?.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        return `data:${mime};base64,${part.inlineData.data}`;
      }
      throw new Error('Görsel verisi boş döndü.');
    } catch (error) {
      if (error instanceof Error && error.message === 'MISSING_API_KEY') {
        return buildFallbackImageUrl(fallbackLabel);
      }
      if (i === maxRetries - 1) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500 * (i + 1)));
    }
  }

  return buildFallbackImageUrl(fallbackLabel);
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
4. "image_prompt_en": Görsel üretici için İngilizce açıklama: Tamamen net, ortalanmış, 8k gerçekçi fotoğraf. ASLA METİN VEYA YAZI İÇERMEYECEK.`;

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

  const imgPrompt =
    generatedData.image_prompt_en ||
    `${generatedData.name_en || generatedData.name_tr}, high quality, realistic`;

  let finalImageUrl: string;
  try {
    finalImageUrl = await generateImageWithRetry(imgPrompt, generatedData.name_tr);
  } catch {
    finalImageUrl = buildFallbackImageUrl(generatedData.name_tr);
  }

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
  const endpoint = await buildEndpoint(DEFAULT_TEXT_MODEL);
  const categoryIds = CATEGORIES.map((c) => c.id).join(', ');

  const systemPrompt = `Sen çocuklara eğitim veren üst düzey bir yapay zeka ansiklopedi asistanısın.
GÖREV: Kullanıcının girdiği "${targetName}" girdisini analiz et ve somut nesneyi, canlıyı veya kavramı tam olarak tespit et.
1. İSİMLENDİRME: Kartın başlığı (name_tr), en bilinen ve yalın Türkçe adıdır. Doğru İngilizce (name_en) ve Kürtçe (name_ku) karşılıklarını ekle.
2. İÇERİK: "distinctive_feature" ve "fascinating_detail" alanlarında nesnenin kendi adını asla geçirme.
3. image_prompt_en: Tamamen ortalanmış, 8k gerçekçi fotoğraf istemi. ASLA METİN İÇERMEZ.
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

  const imgPrompt =
    generatedData.image_prompt_en ||
    `${generatedData.name_en || generatedData.name_tr}, high quality`;

  let finalImageUrl: string;
  try {
    finalImageUrl = await generateImageWithRetry(imgPrompt, generatedData.name_tr);
  } catch {
    finalImageUrl = buildFallbackImageUrl(generatedData.name_tr);
  }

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

export const askCharacterQuestion = async (
  card: Pick<DiscoveryCard, 'name'>,
  question: string,
): Promise<string> => {
  const endpoint = await buildEndpoint(DEFAULT_TEXT_MODEL);
  const systemInstruction = `Sen bilgili, sevimli ve çocukların çok sevdiği bir "${card.name}" karakterisin. Bir çocuk sana merakla soru soruyor. Kendi karakterinin samimi diliyle, çocukların ufkunu açacak, eğlenceli, 1-2 cümlelik öğretici ve sıcak bir cevap ver. Sadece Türkçe yanıt ver.`;

  const data = await fetchWithBackoff(endpoint, {
    contents: [{ parts: [{ text: question }] }],
    systemInstruction: { parts: [{ text: systemInstruction }] },
    safetySettings: CHILD_SAFETY_SETTINGS,
  });

  const ansText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (ansText) return ansText.trim();
  return 'Şu an biraz dinleniyorum, daha sonra tekrar sormaya ne dersin? 🌟';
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

export const generateRiddleText = async (
  targetCard: DiscoveryCard,
): Promise<string> => {
  const endpoint = await buildEndpoint(DEFAULT_TEXT_MODEL);
  const prompt = `Cevabı "${targetCard.name}" olan, çocukların zihnini geliştiren kısa Türkçe bir bilmece yaz. Sadece Türkçe bilmece metnini yaz, cevabı metnin sonunda veya içinde ASLA açıkça yazma!`;

  const data = await fetchWithBackoff(endpoint, {
    contents: [{ parts: [{ text: prompt }] }],
    safetySettings: CHILD_SAFETY_SETTINGS,
  });

  const textAns = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textAns) throw new Error('API boş döndü.');
  return textAns.trim();
};
