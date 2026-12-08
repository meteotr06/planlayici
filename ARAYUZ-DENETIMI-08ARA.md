# Arayüz denetimi — 08.12.2026 (06 Haftalık Planlayıcı)

Dal: `claude/arayuz-denetimi-df2df2` · taban `f3a268b` · damga v31 (DEĞİŞMEDİ, yayın YOK).
Ortam: yerel `127.0.0.1:8766`, `Cache-Control: no-store` veren küçük sunucu, Claude tarayıcı paneli.
Renkler tarayıcının HESAPLADIĞI değerden okundu; zemin kökten aşağı birleştirildi (yarı saydam
katman, `color-mix`, ata `opacity` ve geçişli zeminin her durağı hesaba girdi). Ölçümden önce
`transition/animation: none` uygulandı. Eşik WCAG AA: normal yazı 4,5 · büyük yazı ve simge 3,0.

Kusursuzluk iddia değil, ölçüm kaydıdır (K-54, K-111). Aşağıda ölçülmeyen her şey "ölçülmedi" diye yazılı.

## Özet

| # | Kusur | Önce | Sonra | Durum |
|---|---|---|---|---|
| 1 | Yer tutucu yazılar tarayıcı varsayılanı `#757575` (20 kutu) | 4,04 koyu · 4,08 açık | ≥ 4,5 (12/12 bileşim) | düzeltildi |
| 2 | Blok saat yazısı koyu temada (8 türün hepsi) | 2,97 – 3,66 | en düşük 5,00 | düzeltildi |
| 3 | "Acil" hedef rozeti açık temada (kendi satır zemininde) | 4,44 | 5,16 | düzeltildi |
| 4 | Kurulum kapısı ("📲 Uygulama olarak…") açık temada | **1,03 (görünmez)** | 11,24 | düzeltildi |
| 5 | Esc yalnız blok penceresini kapatıyordu | 1 / 5 pencere | 4 / 5 (odak bilerek hariç) | düzeltildi |
| 6 | Pencere açılınca klavye odağı arkada kalıyordu | 2 / 5 içeride | 5 / 5 | düzeltildi |
| 7 | Pencere açıkken arkadaki sayfa Tab ile geziliyordu | 0 / 5 etkisiz | 5 / 5 (`inert`) | düzeltildi |
| 8 | Pencere kapanınca odak kayboluyordu | 0 / 4 geri dönüyor | 4 / 4 | düzeltildi |
| 9 | Hızlı ekle kutusunda odak izi yok | 1 / 102 öğe izsiz | 0 / 102 | düzeltildi |
| 10 | Tamamlanmış blok (`opacity: .45`) yazısı | 1,69 – 3,07 | aynı | **TASARIM KARARI** (K-108) |
| 11 | `guncelle.js` update() reddi yakalanmıyordu (konsolda yakalanmamış red) | 1 red / 1 çağrı | 0 / 1 | düzeltildi (merkez doğruladı) |

`sinama.html`: önce 112/112 → yeni 12 sınama yazıldı → **KIRMIZI 113/124 (11 kaldı)** → düzeltme → **YEŞİL 124/124**.
Ek tur (#11): sahte servis işçisiyle 1 sınama → **KIRMIZI 124/125** → düzeltme → **YEŞİL 125/125**.

## 1. Metin kontrastı — payda

İki tema × altı vurgu rengi (mavi, okyanus, orman, gün batımı, lavanta, gri) = **12 bileşim**, her ekranda.

| Ekran | Öğe / bileşim | Toplam ölçüm | Önce eşik altı | Sonra |
|---|---|---|---|---|
| Ana ekran, boş veri | 139 | 1 668 | 15 yer tutucu (12/12) + kurulum kapısı (açık 6/6) | 0 |
| Ana ekran, dolu (29 blok, 3 hedef, 2 deneme, konu, kaynak, alışkanlık, boş vakit; 6 açılır bölüm açık) | 266 | 3 192 | blok saati (koyu 6/6), acil rozet (açık 6/6), kurulum kapısı, tamamlanmış blok | yalnız tamamlanmış blok (#10) |
| Bugün görünümü, dolu | 206 | 2 472 | blok saati, acil rozet, kurulum kapısı | 0 |
| Blok ekle penceresi | 17 | 204 | 2 yer tutucu | 0 |
| Blok düzenle penceresi (Sil görünür) | 19 | 228 | — (yalnız sonra ölçüldü) | 0 |
| Program sihirbazı | 30 | 360 | 1 yer tutucu | 0 |
| Günlük karşılama | 19 | 228 | 1 yer tutucu | 0 |
| Ayarlar | 16 | 192 | 0 | 0 |
| Odak sayacı (odak / mola) | 6 + 6 | 144 | 0 | 0 |

Ayrıca `sinama.html` içinde sürekli ölçülenler: 20 yer tutucu × 12 · blok saat ve ad yazısı 8 tür × 12 ·
3 rozet durumu × 12 · kurulum kapısı tema düğmesiyle iki temada ve açık temada sıfırdan açılışta.

Yanlış pozitif (kusur değil): `#bildirim` gizliyken `opacity: 0` olduğu için 1,00 ölçüldü — görünmez halde.

### Kök sebepler
- **#1:** yalnız `.hizli-serit input::placeholder` renk almıştı. Aynı seçim bütün kutulara yayıldı (`var(--soluk)`).
- **#2:** koyu temada blok zemini (tür rengi %22 + kart) `--soluk` için fazla açık. Yalnız koyu temada
  soluk ile yazı renginin yarısı kullanıldı; açık tema zaten geçiyordu (4,78), dokunulmadı.
- **#3:** önceki hesap rozeti beyaz kart üzerinde varsaymış; rozet `--kart-acik` satırında duruyor.
  `--durum-acil` (açık) `#b91c1c` → `#a61b1b`; değişken yalnız bu rozette kullanılıyor.
- **#4:** ortak `kurulum.js` renkleri `<html>` üzerinden okuyor; Planlayıcı açık temayı `body.acik` ile
  kuruyor, `<html>` değişkenleri hep koyu kalıyor. Cihazı açık temada olan her kullanıcı için varsayılan
  durum buydu. Yerel kopya body üzerinden okuyacak ve body sınıfını izleyecek şekilde düzeltildi.
  **ORTAK KOPYA (`HESAP MAKİNESİ\ortak\kurulum.js`) aynı değişikliği almalı** — yoksa yeniden
  kopyalamada kusur geri gelir (sınama yakalar). Merkez ölçtü (08.12.2026): on kopya var, temayı
  body üzerinde kuran TEK uygulama 06 Planlayıcı; öteki uygulamalarda kusur ısırmıyor. Bakım işi,
  acil değil — ama bir uygulama temayı body üzerine taşırsa görünmez kapıyı sessizce miras alır.

## 2. Taşma — payda

SIFIRDAN yükleme, örnek programla dolu veri. Ölçülen: sayfa yatay kaydırması, görüntü dışına taşan öğe,
kesik metin (`overflow: hidden/clip` + `scrollWidth > clientWidth`), etkileşimli öğelerde üst üste binme.

| Boyut | Ekranlar | Öğe | Yatay kayma | Dışarı taşan | Kesik metin | Üst üste |
|---|---|---|---|---|---|---|
| 375 × 812 | karşılama açık · bugün · hafta | 232 · 461 · 605 | 0 | 0 | 0 | 1 (yanlış pozitif) |
| 360 × 640 | karşılama açık · bugün · hafta | 238 · 467 · 611 | 0 | 0 | 0 | 2 (yanlış pozitif) |
| 1280 × 800 | ilk açılış · bugün · hafta | 381 · 610 · 466 | 0 | 0 | 0 | 3 (yanlış pozitif) |
| 375 ve 360 | 5 pencere (blok, sihirbaz, karşılama, ayarlar, odak) | — | 0 | 0 | 0 | 0 |

Üst üste binme raporlarının hepsi kaydırma kabının görünür alanı DIŞINDA kalan, kırpılmış öğe
(takvim `max-height: 70vh`, yan panel `overflow-y: auto`) — tek tek doğrulandı, gerçek binme yok.
360 × 640 de sihirbaz 190 px, karşılama 91 px, ayarlar 22 px kendi içinde dikey kayıyor; düğmeler erişilir.
`sinama.html`: 360 ve 375 genişlikte sıfırdan açılışta yatay taşma 0 px (29 blokla) sürekli ölçülüyor.

## 3. Pencereler ve paneller — payda

Ölçülen: blok ekle, blok düzenle, program sihirbazı, günlük karşılama (sayfa açılışında kendiliğinden
açılan dahil), ayarlar, odak sayacı (odak ve mola fazı), 6 açılır bölüm (Soru Sayacı, Denemeler, Konu
Takibi, Kaynaklarım, Alışkanlıklar, Gelişim), boş veri durumu, bugün görünümü. Hepsi yukarıdaki
kontrast ve taşma tablolarında.

## 4. Klavye — payda

- **Odak görünürlüğü:** 1280 hafta görünümü, dolu veri, **102** odaklanabilir öğe; gerçek Tab ile klavye
  kipine geçildikten sonra her öğe odaklanıp çizgi/gölge/kenar/zemin farkı ölçüldü. Önce 1 izsiz
  (`#hizliGiris`), sonra 0. İz şeride çizildi (`:focus-within`, vurgu renginde).
- **Esc:** 5 pencere. Önce yalnız blok penceresi. Şimdi Esc = arka plana tıklamak: her pencere kendi
  kapanış yolunu kullanır. **Odak sayacı bilerek hariç** — arka plana tıklamayla da kapanmıyordu;
  çalışan sayacı kazara bir tuş bitirmesin. "Bitir" Tab ile bulunur. Gerçek Esc tuşuyla da denendi.
- **Pencerede odak:** açılınca odak pencereye (5/5), açıkken arka plan `inert` (5/5), kapanınca odak
  açan düğmeye döner (4/4 sınandı). Açan, tıklama/tuş anındaki etkin öğedir; `focusin` olayına
  bağlanmadı çünkü belge odakta değilken o olay hiç gelmiyor (ölçüldü — ilk sürüm bu yüzden kaldı).
- **Sekme sırası:** ilk durak "Önceki hafta" (ölçüldü). Sıra DOM sırasına dayanıyor (üst bar → hızlı
  ekle → filtre → takvim → yan panel → alt bağlantılar); her durak tek tek gezilmedi.

## 5. Konsol — payda

Her yüklemede (8 yükleme) iki satır:
1. `Failed to register a ServiceWorker … An unknown error occurred when fetching the script` —
   aynı adreste `sw.js` 200 ve `text/javascript` döndü; panel ortamına özgü görünüyor.
   **Gerçek Chrome üzerinde ölçülmedi.**
2. Yalnız ilk açılışta: `Uncaught (in promise) InvalidStateError: Failed to update a ServiceWorker` —
   kaynak `guncelle.js` (`try { r.update(); } catch (e) {}`): try/catch söz reddini YAKALAMAZ.
   Çevrimdışıyken de aynı yakalanmamış red düşer. İlk turda dokunulmamıştı; merkez kusuru doğruladı,
   ek turda sahte servis işçisiyle (update() çağrılır ve reddeder, çağrı sayılır) KIRMIZI gösterilip
   **düzeltildi**: dönen sözün reddi `.catch` ile yakalanıyor.
   Ortak kopyalar (merkez ölçtü: on kopya, hepsi eski sürüm) aynı satırı almalı — bakım işi.

## Ölçülmedi

- Fareyle üzerine gelme (`:hover`) durumlarının kontrastı.
- Chrome varsayılan odak halkasının renk karşıtlığı (yalnız varlığı ölçüldü).
- Ekran okuyucu: pencerelerde `role="dialog"` / `aria-modal` yok; okuyucuyla denenmedi.
- Gerçek telefon, gerçek Chrome, %200 yakınlaştırma, yazdırma.
- Kurulum kapısı sınıfının öteki uygulamalardaki hali.

## Tasarım kararı bekleyen (K-108, ChatGPT)

**Tamamlanmış blok:** `.blok.tamam { opacity: .45 }` + üstü çizili ad. Ölçüldü (düzeltmeden sonra):
ad yazısı en düşük 2,62, saat yazısı 1,88 — iki temada da eşik altı. Tamamlanmış iş "etkisiz öğe"
değil (tıklanıp düzenlenebiliyor), yani WCAG istisnası kapsamaz. Soluklaştırma bir tasarım dili;
yerine ne konacağı (zemin soluk + yazı tam, yalnız çizgi, yalnız işaret…) tasarımcının kararı.

## Yayın notu

Değişen dosyalar: `stil.css`, `arayuz.js`, `kurulum.js`, `guncelle.js`, `sinama.html`. Damga v31 BIRAKILDI.
Kurulu kullanıcıya inmesi için damga artışı ve yayın gerekir — kullanıcının kendi penceresinde onayı.
