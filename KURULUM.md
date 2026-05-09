# 🎨 Bizim r/place - Kurulum Rehberi

Merhaba! Bu rehber kodlama bilgisi olmayan biri için yazılmıştır.
Adımları **sırayla** takip edin. Toplam süre: ~20 dakika.

✅ **Tamamen ücretsiz** — hiçbir şey için para vermeyeceksiniz.
✅ **Mobil + PC** uyumlu — telefondan da bilgisayardan da oynanır.

İhtiyacınız olanlar:
- Bir Google hesabı (Gmail) — Firebase için
- Bir GitHub hesabı (yoksa açacaksınız) — yayınlamak için
- Bir bilgisayar (kurulum için, oynamak için telefon yeter)

---

## 💰 Maliyet — %100 Ücretsiz

| Servis | Plan | Yeterli mi? |
|---|---|---|
| Firebase Realtime Database | Spark (ücretsiz) | 1 GB depolama, 10 GB/ay indirme — ikiniz için fazlası ile yeter |
| GitHub Pages | Ücretsiz | 100 GB/ay trafik, sınırsız sayfa |
| Domain | `kullaniciadiniz.github.io/bizim-rplace/` (otomatik, ücretsiz) | Evet, normal link gibi çalışır |

> Sadece "bizimrplace.com" gibi özel bir domain isterseniz yıllık ~$10 olur.
> **Kesinlikle gerekli değil** — bedava link gayet iyi çalışır.

---

## 📁 BÖLÜM 1: Dosyaları İnceleyin

`r-place` klasöründe 6 dosya var:

| Dosya | Ne işe yarar? |
|---|---|
| `index.html` | Sayfanın iskeleti |
| `style.css` | Görünüm (mobil + PC uyumlu) |
| `app.js` | Tüm mantık (Türkçe yorumlu) |
| `firebase-config.js` | **Burayı dolduracağız!** |
| `KURULUM.md` | Şu an okuduğunuz dosya |
| `README.md` | Genel özet |

---

## 🔥 BÖLÜM 2: Firebase Projesi Oluştur (10 dk)

Firebase = Google'ın ücretsiz bulut veritabanı.
Pikselleri ve sohbet mesajlarını burada saklayacağız.

### 2.1 - Hesaba gir
1. https://console.firebase.google.com adresine gidin.
2. Google hesabınızla giriş yapın.

### 2.2 - Proje oluştur
1. **"Proje ekle"** (Add project) butonuna tıklayın.
2. Proje adı: `bizim-rplace` (istediğinizi yazabilirsiniz).
3. "Devam"a basın.
4. Google Analytics'i **kapatın** (gerekli değil) → "Proje oluştur".
5. Birkaç saniye bekleyin → "Devam".

### 2.3 - Realtime Database aç
1. Sol menüden **"Build"** → **"Realtime Database"**.
2. **"Veritabanı oluştur"** (Create Database).
3. Konum: **"europe-west1"** seçin (Avrupa, daha hızlı).
4. **"Test modunda başla"** → "Etkinleştir".
   > ⚠️ Test modu 30 gün açıktır. Sonsuza kadar açmak için Bölüm 5'e bakın.

### 2.4 - Web uygulaması ekle
1. Sol üstte **dişli ⚙️** → **"Proje ayarları"**.
2. Sayfayı aşağı kaydırın → **"Uygulamalarınız"** bölümünde
   **`</>` (Web)** simgesine tıklayın.
3. Takma ad: `web` → **"Uygulamayı kaydet"**.
4. Karşınıza şuna benzer kod çıkacak:

```js
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "bizim-rplace.firebaseapp.com",
  databaseURL: "https://bizim-rplace-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "bizim-rplace",
  storageBucket: "bizim-rplace.appspot.com",
  messagingSenderId: "123...",
  appId: "1:123...:web:abc..."
};
```

**BU KODU KOPYALAYIN!** (Tüm `{...}` içeriği)

> ⚠️ Eğer `databaseURL` satırı eksikse: Realtime Database sayfasına geri dönün,
> URL'yi kopyalayın (örn: `https://...firebasedatabase.app`) ve
> `firebase-config.js`'e elle ekleyin.

### 2.5 - firebase-config.js dosyasını doldur
1. `firebase-config.js` dosyasını bir editör ile açın
   ([VS Code](https://code.visualstudio.com) tavsiye edilir, Not Defteri de olur).
2. İçindeki `firebaseConfig = { ... }` bloğunu **sizinkiyle değiştirin**.
3. Başındaki `export` kelimesini **silmeyin!** Yani şöyle olmalı:

```js
export const firebaseConfig = {
  apiKey: "SİZİN-GERÇEK-DEĞERİNİZ",
  authDomain: "...",
  databaseURL: "...",
  // ...vs
};
```

4. Kaydedin (Ctrl+S).

---

## 🌐 BÖLÜM 3: Siteyi İnternete Koy (5 dk)

İki kişi aynı anda oynayacaksanız, dosyaların internette olması lazım.
**GitHub Pages** ile ücretsiz yayınlayacağız.

### 3.1 - GitHub hesabı aç
1. https://github.com → "Sign up" → ücretsiz hesap.

### 3.2 - Yeni repo oluştur
1. Sağ üstte **+** → **"New repository"**.
2. Repository name: `bizim-rplace`
3. **"Public"** seçili olsun.
4. **"Add a README"** kutusunu işaretleyin.
5. **"Create repository"**.

### 3.3 - Dosyaları yükle
1. Repo sayfasında **"Add file"** → **"Upload files"**.
2. `r-place` klasöründeki **6 dosyayı** sürükleyip bırakın.
3. Aşağıda **"Commit changes"** butonuna basın.

### 3.4 - GitHub Pages'i aç
1. Üstte **"Settings"** sekmesine girin.
2. Sol menüden **"Pages"**.
3. **"Source"**: **"Deploy from a branch"**.
4. Branch: **"main"** / **"/(root)"** → **"Save"**.
5. 1-2 dakika bekleyin, sayfayı yenileyin.
6. Yeşil kutuda link çıkacak:
   `https://kullaniciadiniz.github.io/bizim-rplace/`

### 3.5 - Test et!
- Bu linke girin (PC'den).
- **Aynı linki arkadaşınıza yollayın** (telefonundan açsın).
- Aynı anda piksel boyayın → birbirinizi anlık görmelisiniz! 🎉

---

## 📱 BÖLÜM 4: Mobilde Nasıl Oynanır?

### Telefon kontrolleri:
| Hareket | Etki |
|---|---|
| **Tek dokunuş** | Piksel boya |
| **Tek parmak sürükle** | Tuvali kaydır |
| **İki parmak (pinch)** | Yakınlaş / Uzaklaş |
| **➕ ➖ butonları** | Zoom |
| **🔄** | Görüşü ortala |
| **💬 Sohbet butonu (sağ alt)** | Chat'i aç/kapa |

### PC kontrolleri:
| Hareket | Etki |
|---|---|
| **Sol tık** | Piksel boya |
| **Sağ tık + sürükle** veya **sürükle** | Tuvali kaydır |
| **Mouse tekerleği** | Zoom |
| **➕ ➖ 🔄 butonları** | Zoom kontrolleri |

### 💡 Mobil İpucu — "Ana ekrana ekle"
Telefonun tarayıcısında siteyi açın → menüden **"Ana ekrana ekle"** deyin.
Artık uygulama gibi simgeden açılır, daha rahat olur.

---

## 🐛 BÖLÜM 5: Sorun Giderme

**"Bağlanıyor..." yazısı kaybolmuyor**
→ `firebase-config.js` içindeki bilgileri yanlış kopyalamış olabilirsiniz.
   F12'ye basıp Console sekmesinde kırmızı hatayı okuyun.

**Tıklayınca piksel boyanmıyor**
→ Tarayıcı çubuğunda link `https://` ile başlamalı.
   Yerelde dosyayı çift tıklayarak açtıysanız Firebase çalışmaz.

**Mobilde sayfa kayıyor / zoomluyor**
→ `<meta viewport>` ayarımız bunu engellemeli. Eğer hala olursa
   tarayıcıyı kapatıp tekrar açın.

**Arkadaşımın çizimini görmüyorum**
→ İkinizin de aynı GitHub Pages linkini açtığından emin olun.

**Tuvali sıfırlamak istiyorum**
→ Firebase Console → Realtime Database → `pixels` klasörünün yanındaki
  **X** butonuna basın.

---

## 🔒 BÖLÜM 6: (Opsiyonel) Güvenlik Kuralları

Test modu 30 gün sonra kapanır. Sonsuza kadar çalışsın için:

1. Firebase Console → Realtime Database → **"Kurallar"** (Rules) sekmesi.
2. Aşağıdakini yapıştırıp **"Yayınla"**:

```json
{
  "rules": {
    "pixels": {
      ".read": true,
      "$pixel": {
        ".write": true,
        ".validate": "newData.hasChildren(['color', 't']) && newData.child('color').isString() && newData.child('color').val().length <= 7"
      }
    },
    "messages": {
      ".read": true,
      "$msg": {
        ".write": "!data.exists()",
        ".validate": "newData.hasChildren(['nick', 'text', 't']) && newData.child('text').val().length <= 200 && newData.child('nick').val().length <= 15"
      }
    }
  }
}
```

Bu kurallar:
- Herkes okuyabilir/yazabilir (küçük bir oyun için OK)
- Mesajlar değiştirilemez (sadece eklenebilir)
- Mesaj/nick uzunluk sınırı var (spam koruması)

---

İyi eğlenceler! 🎨✨ Takıldığınız yerde sorabilirsiniz.
