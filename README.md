# 🏪 Bizim Market - Multiplayer Oyun

Gerçek zamanlı çok oyunculu market simülasyon oyunu! Arkadaşlarınla birlikte müşterilere hizmet et, puan kazan!

## 🎮 Nasıl Oynanır?

- **Hareket**: W, A, S, D veya Ok tuşları
- **Etkileşim**: Boşluk veya E tuşu
- **Mobil**: Ekrandaki butonları kullan

### Oyun Mekanikleri:
1. Müşteriler kasaya gelir ve bir ürün ister (🍎 Elma, 🍞 Ekmek, 🥛 Süt)
2. İlgili istasyondan ürünü al (Boşluk tuşu)
3. Kasaya git ve müşteriye ver
4. Sabır çubuğu bitmeden servis yap!
5. Yanlış ürünü aldıysan çöp kutusuna at

## 🚀 Yerel Olarak Çalıştır

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini aç.

## 🌐 İnternete Deploy Et (Ücretsiz!)

### Seçenek 1: Render.com (Önerilen)

1. [Render.com](https://render.com)'a kaydol
2. "New +" → "Web Service" seç
3. GitHub repo'nu bağla
4. Render otomatik olarak `render.yaml` dosyasını algılayacak
5. "Create Web Service" butonuna tıkla
6. Deploy tamamlandığında URL'i kopyala ve arkadaşlarınla paylaş!

### Seçenek 2: Railway.app

1. [Railway.app](https://railway.app)'e kaydol
2. "New Project" → "Deploy from GitHub repo" seç
3. Repo'nu seç
4. Railway otomatik deploy edecek
5. Settings → Generate Domain ile URL al
6. URL'i arkadaşlarınla paylaş!

### Seçenek 3: Heroku

```bash
# Heroku CLI yükle, sonra:
heroku create bizim-market
git push heroku main
heroku open
```

## 📱 Mobil Destek

Oyun hem masaüstü hem de mobil cihazlarda çalışır! Telefondan oynamak için:
- Tarayıcıda deploy URL'ini aç
- Ekrandaki ok tuşları ile hareket et
- "AL/VER" butonu ile etkileşim kur

## 🛠️ Teknolojiler

- React + TypeScript
- Socket.IO (gerçek zamanlı multiplayer)
- Express.js
- Vite
- Canvas API

## 📝 Notlar

- Oyun tamamen tarayıcı tabanlı, uygulama indirmeye gerek yok
- Sınırsız oyuncu destekler
- Sunucu her 30 FPS'de güncellenir
- Ses efektleri Web Audio API ile oluşturulur

---

Yapımcı: Sen 💙 | Eğlenceli oyunlar dileriz!
