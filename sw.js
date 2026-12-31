/* TAZE AL -- `cache.add`/`addAll` KULLANMA.
   Istek TARAYICININ HTTP onbelleginden karsilanabilir; yeni damgayla
   kurulan isci ESKI index.html'i gomer, o index eski `?v=` adreslerini
   ister ve kullanici surum artsa da ESKI kodu calistirir. Damga
   denetleyicileri bunu goremez: kaynagin tutarliligina bakarlar,
   iscinin ne gomdugune degil.
   Arsa oturumu buldu (08.09.2026). `{cache:"reload"}` HTTP onbellegini
   atlar; `c.ok` denetimi 404 govdesinin gomulmesini engeller -- `add`
   bunu kendisi yapar, `put` yapmaz.
   ATAR (throw): boylece eski `add` davranisi korunur -- cagri
   yerlerindeki `.catch(...)` ve `try/catch` oldugu gibi calisir. */
const tazeAl = async (k, u) => {
    const c = await fetch(u, { cache: "reload" });
    if (!c || !c.ok) throw new Error("alinamadi: " + u);
    await k.put(u, c);
};

// ================= SERVICE WORKER =================
// Uygulamayı çevrimdışı da çalıştırır: dosyaları önbelleğe alır.
// Yeni sürüm çıkarınca SURUM'u artır ki herkese taze dosyalar gitsin.

const SURUM = "planlayici-v36";
/* ONBELLEK ADI ONEKI -- YALNIZ KENDI ONBELLEKLERIMIZI SILIYORUZ.

   `caches` (CacheStorage) KOKEN basinadir, kapsam basina DEGIL.
   meteotr06.github.io uzerindeki dokuz uygulama ayni onbellek
   listesini paylasir.

   Buradaki temizlik eskiden "adi SURUM olmayan her onbellegi sil"
   diyordu -- yani BUTUN KARDES UYGULAMALARIN onbellegini siliyordu:
   portal, Hesap Araclari, Muhasebe, Kur Pusulasi, Planlayici, Arsa,
   RoastMate, Hava Durumu, Goz Molasi.

   Kullanicinin gordugu sey: ucakta kurulu bir kardes uygulamayi
   aciyor, BOS SAYFA geliyor. Simetrik olduğu icin ailenin cevrimdisi
   vaadi topluca cokuyordu. Hicbir hata mesaji yok; cevrimiciyken her
   sey kusursuz calistigi icin sebep bulunamiyor.

   Sinifi 05 Goz Molasi oturumu buldu ve olctu (`hesap-v95` ile
   `portal-v8` onbellekleri kuruldu; ONCE ikisi de siliniyordu, SONRA
   ikisi de duruyor). Buraya tasindi (K-69).

   ONEK SABITTEN TURETILIR ki ikisi ayrisamasin. Elle yazilsaydi,
   surum adi degistiginde onek geride kalir ve temizlik SESSIZCE
   hicbir seyi silmez olurdu -- eski onbellekler birikirdi. */
const ONEK = SURUM.replace(/v\d+$/, '');

/* DAMGA SURUM'DEN TURETILIYOR, ELLE YAZILMIYOR (03.09.2026).
   Asagidaki liste "?v=23" degerlerini ELLE tasiyordu ve SURUM ayri bir
   yerde duruyordu. Bu tam olarak alttaki uyarinin anlattigi kusurun
   kaynagi: iki yer, tek elle guncelleme, kacinilmaz ayrisma. Kardes
   uygulamada (09 Hesap Araclari) bu zaten turetilmise cevrilmisti;
   buraya tasinmamisti -- K-69.
   Artik ikisi ayri yazilamaz: damga tek kaynaktan gelir. */
const DAMGA = "v=" + SURUM.replace(/^\D*v/, "");
const DOSYALAR = [
    // ⚠️ BU LİSTE index.html'İ BİREBİR YANSITMALI.
    // Ölçüldü (27.08.2026, CANLIDA): index.html "cekirdek.js?v=19" istiyordu,
    // burası "?v=17" saklıyordu. Farklı anahtar = hiç eşleşme. Çevrimiçi
    // hiçbir şey bozulmaz; internet kesikken uygulama YARIM açılır — yani
    // çevrimdışı katmanı tam da iş görmesi gereken anda boş döner.
    // Sürüm artırırken index.html ile birlikte BURAYI da güncelle.
    // NOT (03.09.2026): burada eskiden "`yayin_denetle.py` bunu artik
    // denetliyor" yaziyordu. BU PROJEDE OYLE BIR BETIK YOK (klasorde hic
    // .py dosyasi yok) -- okuyan kisiye var olmayan bir nobetciye guven
    // veriyordu. Susan nobetciden kotusu, VAR SANILAN nobetcidir.
    // Yerine yapisal cozum: damga artik SURUM'den turetiliyor, yani iki
    // yerin ayrismasi ARTIK MUMKUN DEGIL.
    "./",
    "./index.html",
    /* DAMGALI (03.09.2026). Burada damgasiz "./kurulum.js" yaziyordu ama
       index.html "kurulum.js?v=NN" istiyor -- FARKLI ANAHTAR, cevrimdisi
       hic eslesmiyordu. Listenin hemen ustundeki "BU LISTE index.html'I
       BIREBIR YANSITMALI" uyarisinin ta kendisi; uc dosyada uyuluyor,
       dorduncusunde uyulmamis. Damga turetilince otekiler kendiliginden
       duzeldi, bu satir damgasiz oldugu icin geride kaldi ve ancak
       "index.html ne istiyor / onbellekte ne var" diye KARSILASTIRINCA
       gorundu. Listeye bakmak yetmiyor, iki tarafi esletmek gerekiyor. */
    "./kurulum.js?" + DAMGA,
    "./guncelle.js?" + DAMGA,
    "./stil.css?" + DAMGA,
    "./cekirdek.js?" + DAMGA,
    "./arayuz.js?" + DAMGA,
    "./manifest.json",
    "./ikon-192.png",
    "./ikon-512.png",
    "./ikon-maskeli.png"
];

self.addEventListener("install", (olay) => {
    olay.waitUntil(
        /* TEK TEK EKLENIR, `addAll` DEGIL. `addAll` hep-ya-hictir:
           listedeki tek bir dosya inmezse HICBIRI onbellege girmez ve
           cevrimdisi katman komple duser -- ustelik cevrimiciyken
           hicbir belirti vermez. Kardes uygulamada olculup duzeltilmis,
           buraya tasinmamisti (K-69). */
        caches.open(SURUM).then((onbellek) =>
            Promise.all(DOSYALAR.map((u) => tazeAl(onbellek, u).catch(() => null))))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (olay) => {
    // Eski sürümlerin önbelleklerini temizle
    olay.waitUntil(
        caches.keys().then((adlar) =>
            Promise.all(adlar.filter(ad => ad !== SURUM && ad.startsWith(ONEK)).map(ad => caches.delete(ad)))
        ).then(() => self.clients.claim())
    );
});

/* ================= FETCH =================
   BU DOSYA ESKI KALIPTAYDI. Bes kardes uygulamada (07 Kur Pusulasi,
   09 Hesap Araclari, 10 Arsa Rehberi ...) olculerek kapatilan uc koruma
   burada YOKTU. Gerekce yorumlari o dosyalarda zaten yaziliydi; buraya
   tasindi (K-69).

   Olculdu (01.09.2026, http://127.0.0.1:8756 uzerinde, sahte bir
   ServiceWorkerGlobalScope icinde bu dosyanin kendi kaynagi kosturularak).
   DUZELTMEDEN ONCEKI DURUM:
     1) Dis kaynakli GET   : KALDI  -- dis istege karisiyor
     2) POST istegi        : KALDI  -- POST'a karisiyor
     3) Gorsel + ag yok    : KALDI  -- gorsel istegine HTML donuyor, durum 200
     4) Sayfa + ag yok     : GECTI
     5) Sunucu 500 dondu   : KALDI  -- 500 onbellege alindi (cekirdek.js?v=19)

   Her birinin ne demek oldugu:
     (1) Baska bir alan adina giden istekler bu servis iscisinden geciyordu.
         Bugun disariya istek yok, ama yarin bir yazi tipi ya da API eklenirse
         cevaplari sessizce onbellege alinir ve ESKI VERI TAZE sanilir.
     (2) POST'a karisilinca istek onbellege alinmaya calisiliyor; POST
         onbelleklenemez, ustelik bu tur istekler zaten ag ister.
     (3) EN AGIRI: ag koptugunda BASARISIZ HER ISTEGE index.html donuyordu.
         Yani bir .js istegine HTML gidiyor ve tarayici
         "Unexpected token '<'" ile uygulamayi komple oldururdu. Ayni hata
         07 Kur Pusulasi'nda olculerek yakalandi; cozum orada da bu.
     (5) Sunucu 500 / 404 dondugunde bozuk cevap onbellege yaziliyordu.
         Bir kez yazildi mi, ag geri gelse bile cevrimdisi acilista o bozuk
         cevap veriliyor.

   KURAL 1: yalniz kendi alan adimiz, yalniz GET.
   KURAL 2: ag once (icerik guncel kalsin), olmazsa onbellek.
   KURAL 3: index.html yedegi YALNIZCA gercek sayfa (navigate) istegine.
            Digerlerinde durust ol: 504 don, sahte icerik verme.
   KURAL 4: yalniz `ok` cevaplar onbellege alinir.

   NOT: SURUM ve yukaridaki DOSYALAR listesi bilerek ELLENMEDI --
   surum damgasini artirmak yayin adimi, merkeze ait. */
/* ZAYIF INTERNET (28.12.2026). Internet kopuk degil ama cevap gelmiyorsa
   sayfa SURESIZ bekliyordu: kurulu uygulama bos ekranda kaliyordu.
   Simdi 2,5 saniyede gelmezse eldeki kopya acilir; ag cevabi gelince
   onbellek arkada yine tazelenir. Elde kopya yoksa beklemeye devam. */
const BEKLEME_MS = 2500;
function gecikirse(olay, ag, yedek) {
  olay.waitUntil(ag.then(() => {}, () => {}));
  return new Promise((ver, hata) => {
    const z = setTimeout(() => yedek().then((y) => { if (y) ver(y); }, () => {}), BEKLEME_MS);
    ag.then((y) => { clearTimeout(z); ver(y); }, (h) => { clearTimeout(z); hata(h); });
  });
}

self.addEventListener("fetch", (olay) => {
    const istek = olay.request;

    // KURAL 1
    if (istek.method !== "GET") return;
    let adres;
    try { adres = new URL(istek.url); } catch (e) { return; }
    if (adres.origin !== self.location.origin) return;   // dis kaynaklara hic dokunma

    // KURAL 2
    /* DAMGALI DOSYA ("?v=NN") degismez: eldeki kopya hemen verilir. */
    if (/^\?v=\d+$/.test(adres.search)) {
        olay.respondWith(caches.match(istek).then((y) => y || fetch(istek).then((c) => {
            if (c && c.ok) { const k = c.clone(); caches.open(SURUM).then((o) => o.put(istek, k)).catch(() => {}); }
            return c;
        })));
        return;
    }

    olay.respondWith(gecikirse(olay,
        fetch(istek)
            .then((yanit) => {
                // KURAL 4: bozuk cevabi onbellege yazma
                if (yanit && yanit.ok) {
                    const kopya = yanit.clone();
                    caches.open(SURUM).then((onbellek) => onbellek.put(istek, kopya)).catch(() => {});
                }
                return yanit;
            })
            .catch(() => caches.match(istek).then((y) => {
                if (y) return y;

                /* Damga uyusmazsa onbellek kacirir. Yukaridaki DOSYALAR
                   listesi "?v=19" ile dolar; kullanicinin elindeki SAYFA
                   hala eski olup "?v=18" isteyebilir. Ag zaten koptu, o
                   yuzden burada damgayi yok sayip onbellekteki kopyayi
                   vermek tek dogru davranis -- yoksa cevrimdisi katmani
                   tam da is gormesi gereken anda bos doner.
                   (10 Arsa Rehberi'nde ayni sey olculerek bulundu.)
                   Bu yalnizca AG KOPUKKEN calisir; cevrimiciyken hep
                   taze dosya gelir. */
                return caches.match(istek, { ignoreSearch: true }).then((y2) => {
                    if (y2) return y2;

                    // KURAL 3
                    if (istek.mode === "navigate") return caches.match("./index.html");
                    return new Response("", { status: 504, statusText: "Baglanti yok" });
                });
            })),
        () => caches.match(istek).then((y) => y || (istek.mode === "navigate" ? caches.match("./index.html") : undefined))
    ));
});

/* HATIRLATMA: Android bildirimi buradan acilir (arayuz.js hatirlat).
   Dokununca acik pencere one gelir, yoksa uygulama acilir. */
self.addEventListener("notificationclick", (olay) => {
    olay.notification.close();
    olay.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((p) => {
        const bizim = p.find((x) => x.url.startsWith(self.registration.scope));
        return bizim ? bizim.focus() : self.clients.openWindow("./");
    }));
});
