# Keşif Kütüphanesi (Expo / iOS App Store Edition)

Çocuklar için üç dilli (**Türkçe / İngilizce / Kürtçe-Kurmanci**) interaktif keşif ve bilgi ansiklopedisi uygulaması. Orijinal tek dosyalık prototipin tüm ana yapısı, 18 kategorisi, 1.593 kelimelik sözlüğü ve 5 sekmesi korunarak **Expo Router + TypeScript + iOS App Store uyumlu** modüler bir mobil uygulamaya dönüştürülmüştür.

---

## iPhone'da Expo Go ile Hemen Açma

### Yöntem 1: Bilgisayarınızdan Çalıştırma (Önerilen)

```bash
git clone https://github.com/serkanal47/kesif-kutuphanesi.git
cd kesif-kutuphanesi
npm install
npx expo start
```

1. iPhone'unuza App Store'dan **Expo Go** uygulamasını yükleyin.
2. Terminalde çıkan **QR kodu** iPhone Kameranızla okutup **Expo Go** içinde açın.
3. Bilgisayar ve telefon farklı ağlardaysa tünel modunu kullanın:
   ```bash
   npm run tunnel
   ```

### Yöntem 2: Bilgisayar Kurulumu Olmadan (GitHub Codespaces)

1. GitHub reposunda **Code → Codespaces → Create codespace on main** butonuna tıklayın (`npm install` otomatik tamamlanır).
2. Açılan terminalde şu komutu çalıştırın:
   ```bash
   npm run tunnel
   ```
3. Ekrandaki QR kodu iPhone **Expo Go** ile okutarak anında çalıştırın.

### Yapay Zeka (Gemini) Anahtarını Girme

- **Uygulama içinden (en kolay):** Üst sağdaki **Kalkan (Ebeveyn Ayarları)** simgesine dokunun → matematik doğrulamasını geçin → Gemini API anahtarınızı (veya proxy URL'nizi) girip kaydedin. Anahtar **iOS Keychain** içinde şifreli saklanır.
- **Veya `.env` dosyası ile:**
  ```bash
  cp .env.example .env
  # .env içinde EXPO_PUBLIC_GEMINI_API_KEY=... değerini doldurun
  ```

---

## Proje Mimarisi

```text
kesif-kutuphanesi/
├── app/
│   ├── _layout.tsx             # Kök navigasyon, güvenli alanlar, üst bar ve global modallar
│   └── (tabs)/
│       ├── _layout.tsx         # 5 sekmeli alt menü (Keşfet, Asistan, Atölye, Hafıza, Yönetim)
│       ├── index.tsx           # 1. Keşfet
│       ├── assistant.tsx       # 2. Asistan (Özel Kart Üretici)
│       ├── workshop.tsx        # 3. Atölye (4 Sınav Modu + Yapay Zeka Bilmecesi)
│       ├── memory.tsx          # 4. Hafıza (Öğrenilen Kartlar Tekrarı)
│       └── manage.tsx          # 5. Yönetim (Öğrenilmişler / Keşfedilecekler / Yedekle-Yükle)
├── src/
│   ├── types/                  # TypeScript veri modelleri
│   ├── constants/              # Tema, 18 kategori, seviyeler ve 1.593 temel kelime
│   ├── services/               # Gemini AI, yerel AsyncStorage, Firebase, native TTS, sıkıştırma, yedekleme
│   ├── context/                # Merkezi uygulama durumu (AppContext)
│   ├── components/             # Tekrar kullanılabilir native bileşenler & Ebeveyn Kilidi
│   └── utils/                  # Türkçe metin yardımcıları ve iOS Haptics
├── app.json                    # iOS Privacy Manifest, Bundle ID, İkonlar ve Expo eklentileri
└── eas.json                    # EAS Build & App Store Connect dağıtım profilleri
```

---

## iOS App Store'a Yayınlama (EAS Build)

1. `app.json` içindeki `ios.bundleIdentifier` değerini kendi geliştirici hesabınıza göre güncelleyin (örn. `com.sizinadiniz.kesifkutuphanesi`).
2. `eas.json` içindeki `submit.production.ios` alanlarını Apple Developer bilgilerinizle doldurun.
3. EAS CLI ile derleme ve gönderim yapın:

```bash
npm install -g eas-cli
eas login
eas init
eas build --platform ios --profile production
eas submit --platform ios --profile production
```

## App Store Uyumluluk Notları

- **Privacy Manifest (`PrivacyInfo.xcprivacy`)**: `app.json` içine Apple'ın zorunlu tuttuğu `NSPrivacyTracking: false` ve erişilen API neden kodları (`CA92.1`, `C617.1`, `E174.1`, `35F9.1`) eklendi.
- **Ebeveyn Kilidi (Guideline 1.3)**: Ayarlar ve Hafıza Sıfırlama gibi hassas işlemler matematik tabanlı ebeveyn kapısı ile korunur.
- **Çocuk Güvenliği**: Gemini isteklerinde en sıkı çocuk güvenliği filtreleri (`BLOCK_LOW_AND_ABOVE`) aktiftir; reklam veya kullanıcı takibi yoktur.
- **Yaş Derecelendirmesi (4+ / Çocuk Kategorisi) İpucu**: Orijinal kelime listeniz eksiksiz korunmuştur; App Store'da **Çocuk (Kids / 4+)** kategorisini hedefliyorsanız `src/constants/baseWords.ts` içindeki `Şarap`, `Bira` (`gida_besin`) ve `Tütün` (`tarim_bitkiler`) kelimelerini gözden geçirmeniz önerilir.
- **Üretim Güvenliği**: App Store'a çıkarken istemci paketinde API anahtarı gömmemek için `EXPO_PUBLIC_GEMINI_PROXY_URL` ile küçük bir sunucu proxy'si kullanmanız tavsiye edilir.
