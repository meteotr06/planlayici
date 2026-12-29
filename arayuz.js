// ================= ARAYÜZ =================
// Burada sadece EKRAN işleri var: gün akışı, hafta, ekleme, bölümler.
// Hesap ve kayıt işleri cekirdek.js'de.
//
// DÜZEN (29.12.2026): üç bölüm var.
//   Bugün : şimdi ne var, sırada ne var (telefonda açılış ekranı)
//   Hafta : telefonda yedi satır, geniş ekranda saat çizelgesi
//   Diğer : seyrek kullanılan her şey; bölümler ancak açılınca çizilir

const GUN_ADLARI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const AY_ADLARI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
                   "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

const KATEGORILER = {
    ders:    { ad: "Ders",    renk: "#f2a43a" },
    is:      { ad: "İş",      renk: "#35b8a6" },
    etut:    { ad: "Çalışma", renk: "#e8708a" },
    spor:    { ad: "Spor",    renk: "#3aa9dc" },
    yemek:   { ad: "Yemek",   renk: "#74b957" },
    uyku:    { ad: "Uyku",    renk: "#7f87b5" },
    serbest: { ad: "Serbest", renk: "#a07be8" },
    genel:   { ad: "Diğer",   renk: "#959bb8" }
};

const SAAT_YUKSEKLIK = 42;      // geniş ekranda 1 saat kaç piksel
const genisSorgu = window.matchMedia("(min-width: 760px)");
const genisMi = () => genisSorgu.matches;
const ikiSutunSorgu = window.matchMedia("(min-width: 1000px)");   // "Diğer"de liste ve sayfa yan yana
const sayfadaMi = () => digerAcik && !!acikSayfa && !ikiSutunSorgu.matches;

let haftaKaydirma = 0;          // 0 = bu hafta, -1 = geçen, 1 = gelecek
let seciliGun = bugunNo();      // gün akışında bakılan gün (0 = Pazartesi)
let duzenlenenId = null;        // pencere açıkken düzenlenen iş (yeni ise null)
let duzenlenenHafta = null;     // o işin haftası
let ilkCizelge = true;
let gizliKategoriler = new Set(); // "Görünen türler"de kapatılanlar
// Telefon her açılışta bugünü gösterir; geniş ekran son seçimi hatırlar.
let gorunum = genisMi() ? (depoOku("gorunum") || "hafta") : "bugun"; // "hafta" | "bugun"
let digerAcik = false;          // "Diğer" bölümü açık mı
let acikSayfa = null;           // "Diğer" içinde açık alt sayfa
let gecmisAcik = null;          // "Geride kalan": kullanıcı açtı mı, kapattı mı (null: dokunmadı)
let cizilenGun = "";            // ekran hangi gün için çizildi (gece yarısı geçince tazelenir)

function el(id) { return document.getElementById(id); }
function yap(etiket, sinif, metin) {
    const e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin !== undefined) e.textContent = metin;
    return e;
}
function dugmeYap(sinif, metin, islev, etiket) {
    const b = yap("button", sinif, metin);
    b.type = "button";
    if (etiket) { b.setAttribute("aria-label", etiket); b.title = etiket; }
    b.onclick = islev;
    return b;
}
// Çizgi simge; şekilleri index.html başındaki <symbol> listesinde.
function simge(ad, sinif) {
    return '<svg class="' + (sinif || "simge") + '" aria-hidden="true"><use href="#s-' + ad + '"/></svg>';
}
function silDugmesi(ad, islev) {
    const b = dugmeYap("sil-dugme", "", islev, ad + " sil");
    b.innerHTML = simge("kapat");
    return b;
}
function esc(m) {
    const d = document.createElement("div");
    d.textContent = m;
    return d.innerHTML;
}
function kategoriOf(k) { return KATEGORILER[k] || KATEGORILER.genel; }
function kategoriSimge(k) { return simge("k-" + (KATEGORILER[k] ? k : "genel")); }

function bugunNo() { return (new Date().getDay() + 6) % 7; }
function simdiDk() { const s = new Date(); return s.getHours() * 60 + s.getMinutes(); }
function bakilanTarih() {
    const t = new Date();
    t.setDate(t.getDate() + haftaKaydirma * 7);
    return t;
}
function bakilanAnahtar() { return haftaAnahtari(bakilanTarih()); }
function gunTarihi(gun) {
    const t = haftaBaslangici(bakilanTarih());
    t.setDate(t.getDate() + gun);
    return t;
}
function bitisDk(b) { return dakika(b.bit) ?? dakika(b.bas) + 30; }
function tarihMetni(t) { return t.getDate() + " " + AY_ADLARI[t.getMonth()]; }

function dakToSaat(dak) {
    dak = Math.max(0, Math.min(1439, dak));
    return String(Math.floor(dak / 60)).padStart(2, "0") + ":" + String(dak % 60).padStart(2, "0");
}
function sureMetni(dk) {
    const s = Math.floor(dk / 60), d = dk % 60;
    if (s === 0) return d + " dk";
    if (d === 0) return s + " sa";
    return s + " sa " + d + " dk";
}

// Çekirdeğin hazır cümleleri eski ekranın sözleriyle ve resimli simgelerle
// yazılı. Çekirdeğe dokunulmaz (kural ve sınama orada); sözler burada,
// yalnız GÖSTERİLİRKEN yeni ekrana uydurulur. Kayda hiçbir şey yazılmaz.
const SADE_SOZ = [
    [/☀️ düğmesiyle ya da ⚡ çubukla doldurabilirsin/g, "Hızlı ekleme kutusuna yazarak doldurabilirsin"],
    [/Hızlı ekleme çubuğuyla bir şeyler ekleyebilirsin/g, "Hızlı ekleme kutusuna yazabilirsin"],
    [/yandaki karttan/g, "yukarıdaki karttan"], [/Boş Vakitte/g, "Boş vakitte"],
    [/✅ /g, "✓ "], [/⬜ /g, "○ "], [/▫️ /g, "• "],
    [/ blok var/g, " iş var"], [/ blok planladın/g, " iş planladın"], [/tek bir blok bitir/g, "tek bir iş bitir"],
    [/de bir blok bitir/g, "de bir iş bitir"], [/(\d+) bloğun var/g, "$1 işin var"], [/ çalışma bloğu ekleyeyim/g, " çalışma ekleyeyim"],
    [/uyku bloğu/g, "uyku"], [/ufak bir blokla/g, "ufak bir işle"], [/ — /g, ", "],
    [/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu, ""],
    [/[ ]{2,}/g, " "], [/ ([.,!?)])/g, "$1"], [/\( /g, "("], [/^ +| +$/gm, ""]
];
function sade(m) {
    for (const [a, b] of SADE_SOZ) m = m.replace(a, b);
    return m;
}

// ---------- Bölümler: Bugün, Hafta, Diğer ----------
function bolumAc(ad, yon) {
    if (ad === "diger") digerAcik = true;
    else {
        digerAcik = false;
        if (gorunum !== ad) { gorunum = ad; depoYaz("gorunum", ad); }
    }
    acikSayfa = null;
    ciz();
    el("govde").scrollTop = 0;
    kaydir(digerAcik ? "diger" : "takvimIc", yon || 0);
}
// Bölüme yeniden dokunmak bugüne döndürür.
el("sekmeBugun").onclick = () => { bugundeyim(); bolumAc("bugun"); };
el("sekmeHafta").onclick = () => { if (gorunum === "hafta" && !digerAcik) bugundeyim(); bolumAc("hafta"); };
el("sekmeDiger").onclick = () => bolumAc("diger");

function bugundeyim() { haftaKaydirma = 0; seciliGun = bugunNo(); }
function bugunMu() { return haftaKaydirma === 0 && seciliGun === bugunNo(); }

// Bir gün ya da bir hafta ileri / geri.
function ilerle(yon) {
    if (gorunum === "bugun") {
        seciliGun += yon;
        if (seciliGun > 6) { seciliGun = 0; haftaKaydirma++; }
        if (seciliGun < 0) { seciliGun = 6; haftaKaydirma--; }
    } else haftaKaydirma += yon;
    ciz();
    if (!genisMi()) el("govde").scrollTop = 0;
    kaydir("takvimIc", yon);
}
el("oncekiHafta").onclick = () => ilerle(-1);
el("sonrakiHafta").onclick = () => ilerle(1);
el("buHafta").onclick = () => { bugundeyim(); ciz(); kaydir("takvimIc", 0); };

// Geçiş: yalnız yer ve saydamlık, 160 ms. Hiç koşmasa da içerik yerindedir.
function kaydir(id, yon) {
    const e = el(id);
    e.classList.remove("gel", "gel-sag", "gel-sol");
    void e.offsetWidth;
    e.classList.add(yon > 0 ? "gel-sag" : yon < 0 ? "gel-sol" : "gel");
}
document.addEventListener("animationend", (e) => { if (e.target.classList) e.target.classList.remove("gel", "gel-sag", "gel-sol"); });

// Telefonda gün akışını parmakla yana çekmek günü değiştirir.
// Kenardan başlayan çekiş telefonun kendi "geri" hareketidir, dokunulmaz.
let dokunma = null;
el("govde").addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    dokunma = e.touches.length === 1 && t.clientX > 28 && t.clientX < innerWidth - 28 ? { x: t.clientX, y: t.clientY } : null;
}, { passive: true });
el("govde").addEventListener("touchend", (e) => {
    if (!dokunma || digerAcik || genisMi()) return;
    const t = e.changedTouches[0], dx = t.clientX - dokunma.x, dy = t.clientY - dokunma.y;
    dokunma = null;
    if (Math.abs(dx) > 64 && Math.abs(dx) > 2 * Math.abs(dy)) ilerle(dx < 0 ? 1 : -1);
}, { passive: true });

// ---------- Başlık ----------
function haftaAraligi() {
    const pzt = haftaBaslangici(bakilanTarih());
    const pazar = new Date(pzt);
    pazar.setDate(pazar.getDate() + 6);
    return pzt.getDate() + (pzt.getMonth() === pazar.getMonth() ? "" : " " + AY_ADLARI[pzt.getMonth()]) + " – " + tarihMetni(pazar);
}

function basligiCiz() {
    const etiket = el("haftaEtiketi"), alt = el("ozet");
    const gunMu = gorunum === "bugun";
    if (digerAcik) {
        etiket.textContent = sayfadaMi() ? document.querySelector('.sayfa[data-ad="' + acikSayfa + '"] h2').textContent : "Diğer";
        alt.textContent = "";
    } else if (gunMu) {
        const t = gunTarihi(seciliGun);
        const fark = Math.round((new Date(t).setHours(12, 0, 0, 0) - new Date().setHours(12, 0, 0, 0)) / 86400000);
        etiket.textContent = GUN_ADLARI[seciliGun];
        const isler = gorunenler(bakilanAnahtar(), seciliGun);
        alt.textContent = (fark === 1 ? "Yarın, " : fark === -1 ? "Dün, " : "") + tarihMetni(t) + (t.getFullYear() !== new Date().getFullYear() ? " " + t.getFullYear() : "") +
            (isler.length && (fark === 0 || genisMi()) ? " · " + isler.filter(b => b.tamam).length + "/" + isler.length + " bitti" : "");
    } else {
        const o = haftaOzeti(bakilanAnahtar());
        const ad = { "0": "Bu hafta", "1": "Gelecek hafta", "-1": "Geçen hafta" }[haftaKaydirma];
        etiket.textContent = ad || haftaAraligi();
        alt.textContent = (ad ? haftaAraligi() : String(gunTarihi(6).getFullYear())) +
            (o.toplam ? " · " + o.biten + "/" + o.toplam + " bitti" + (genisMi() ? " · " + sureMetni(o.dakikaToplam) + " planlı" : "") : "");
    }
    document.querySelector(".oklar").hidden = digerAcik;
    el("geriBtn").hidden = !sayfadaMi();
    el("buHafta").hidden = digerAcik || (gunMu ? bugunMu() : haftaKaydirma === 0);
    for (const [id, ad] of [["oncekiHafta", "Önceki "], ["sonrakiHafta", "Sonraki "]]) {
        el(id).setAttribute("aria-label", ad + (gunMu ? "gün" : "hafta"));
        el(id).title = ad + (gunMu ? "gün" : "hafta");
    }
    for (const [id, acik] of [["sekmeBugun", !digerAcik && gunMu], ["sekmeHafta", !digerAcik && !gunMu], ["sekmeDiger", digerAcik]]) {
        if (acik) el(id).setAttribute("aria-current", "page"); else el(id).removeAttribute("aria-current");
    }

    const yakin = enYakinHedef();
    el("anaSayac").hidden = !yakin;
    if (yakin) el("anaSayac").innerHTML = simge("hedef") + "<span>" + esc(yakin.ad) + "</span><b>" + (yakin.kalan === 0 ? "Bugün" : yakin.kalan + " gün") + "</b>";

    el("gizliUyari").hidden = !gizliKategoriler.size;
    el("gizliUyari").textContent = gizliKategoriler.size + " tür gizli. Hepsini göster";
}
el("gizliUyari").onclick = () => { gizliKategoriler.clear(); ciz(); };

function gorunenler(anahtar, gun) {
    return gunBloklari(anahtar, gun).filter(b => b.bas && !gizliKategoriler.has(b.kategori));
}

// ---------- Gün akışı ----------
// Şimdiki iş, yoksa sıradaki iş. Bitti denen iş atlanır.
function siradakiIs() {
    const liste = gorunenler(haftaAnahtari(new Date()), bugunNo()), dk = simdiDk();
    const suan = liste.filter(b => !b.tamam && dakika(b.bas) <= dk && bitisDk(b) > dk).pop();
    if (suan) return { tur: "simdi", b: suan, liste };
    const sonra = liste.find(b => !b.tamam && dakika(b.bas) > dk);
    if (sonra) return { tur: "sirada", b: sonra, liste };
    return { tur: liste.length ? "bitti" : "bos", b: null, liste };
}

function yarinMetni() {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    const ilk = gorunenler(haftaAnahtari(t), (t.getDay() + 6) % 7)[0];
    return ilk ? "Yarın ilk iş " + ilk.bas + ", " + ilk.metin + "." : "Yarın için plan yok.";
}

let simdiIzi = "";
function simdiCiz() {
    const kutu = el("simdi");
    // Hafta görünümünde yalnız geniş ekranda, yan sütunda durur.
    const goster = !digerAcik && (gorunum === "bugun" ? bugunMu() : genisMi());
    kutu.hidden = !goster;
    if (!goster) { simdiIzi = ""; return null; }
    const s = siradakiIs(), anahtar = haftaAnahtari(new Date());
    simdiIzi = s.tur + (s.b ? s.b.id : "");
    kutu.className = "simdi " + s.tur;
    kutu.innerHTML = "";
    if (s.b) {
        const b = s.b;
        const ac = dugmeYap("simdi-ac", "", () => pencereAc(b.id, 0, "", "", anahtar));
        ac.setAttribute("aria-label", (s.tur === "simdi" ? "Şimdi: " : "Sırada: ") + b.metin + ", " + b.bas + "–" + b.bit + ". Düzenle");
        ac.innerHTML = "<span class='simdi-ust'></span><strong>" + esc(b.metin) + "</strong><span class='simdi-saat'>" + b.bas + "–" + b.bit + "</span>" +
            (b.not ? "<span class='simdi-not'>" + esc(b.not) + "</span>" : "");
        kutu.append(ac);
        const d = yap("div", "simdi-dugmeler");
        d.append(dugmeYap("simdi-bitti", "Bitti", () => bittiDe(anahtar, b)), dugmeYap("simdi-odak", "Odaklan", () => odakAc(b.metin)));
        const cubuk = yap("div", "simdi-cubuk");
        cubuk.append(yap("i"));
        kutu.append(d, cubuk);
    } else if (s.tur === "bitti") {
        const biten = s.liste.filter(b => b.tamam).length;
        kutu.append(yap("strong", "", biten === s.liste.length ? "Bugün hepsi bitti" : "Bugünlük bu kadar"),
            yap("p", "", (biten < s.liste.length ? biten + "/" + s.liste.length + " iş bitti. " : "") + yarinMetni()));
    } else {
        const hicYok = tamamenBosMu();
        kutu.append(yap("strong", "", "Bugün boş"),
            yap("p", "", genisMi() ? "İşini üstteki kutuya yaz ya da söyle." : "İşini aşağıya yaz ya da söyle."));
        const b = dugmeYap("simdi-bitti", hicYok ? "Örnek programla başla" : "Günümü planla", hicYok ? ornekSor : checkinAc);
        b.id = hicYok ? "ornekBtn" : "bugunPlanBtn";
        kutu.append(b);
    }
    simdiYaz(s);
    return s;
}
// Yalnız değişen yazılar: dakikada bir çağrılır, düğmeler yerinde kalır.
function simdiYaz(s) {
    const ust = el("simdi").querySelector(".simdi-ust");
    if (!ust || !s.b) return;
    const bas = dakika(s.b.bas), bit = bitisDk(s.b), dk = simdiDk();
    ust.textContent = s.tur === "simdi" ? "Şimdi · " + sureMetni(bit - dk) + " kaldı" : "Sırada · " + sureMetni(bas - dk) + " sonra";
    el("simdi").querySelector(".simdi-cubuk i").style.transform =
        "scaleX(" + (s.tur === "simdi" ? Math.max(0.02, (dk - bas) / Math.max(1, bit - bas)) : 0) + ")";
}

function bittiDe(anahtar, b) {
    blokIsaretle(anahtar, b.id);
    ciz();
    isaretSonrasi(anahtar, b, true);
}
function isaretSonrasi(anahtar, b, bitti) {
    if (!bitti) return;
    bildirimGoster(bugunHersheyBittiMi() && anahtar === haftaAnahtari(new Date()) && b.gun === bugunNo()
        ? "Bugünün bütün işleri bitti, helal!" : "Bitti: " + b.metin,
        "Geri al", () => { if (blokTamamMi(anahtar, b.id)) blokIsaretle(anahtar, b.id); ciz(); });
}
function tikYap(anahtar, b) {
    const l = yap("label", "tik");
    const k = yap("input");
    k.type = "checkbox";
    k.checked = b.tamam;
    k.setAttribute("aria-label", b.metin + " bitti");
    k.onchange = () => {
        blokIsaretle(anahtar, b.id);
        ciz();
        isaretSonrasi(anahtar, b, !b.tamam);
        const yeni = document.querySelector('[data-id="' + b.id + '"] .tik input');
        if (yeni) yeni.focus({ preventScroll: true });
    };
    const c = yap("span");
    c.innerHTML = simge("tik");
    l.append(k, c);
    return l;
}

function isSatiri(anahtar, b, suan) {
    const s = yap("div", "is" + (b.tamam ? " tamam" : "") + (suan ? " suan" : ""));
    s.dataset.id = b.id;
    s.style.setProperty("--renk", kategoriOf(b.kategori).renk);
    const ac = dugmeYap("is-ac", "", () => pencereAc(b.id, 0, "", "", anahtar));
    ac.innerHTML = "<span class='is-saat'><b>" + b.bas + "</b>" + (b.bit || "") + "</span>" +
        "<span class='is-im'>" + kategoriSimge(b.kategori) + "</span>" +
        "<span class='is-ad'><b>" + esc(b.metin) + (b.tekrarli ? simge("tekrar", "mini") : "") + "</b>" +
        (b.not ? "<small>" + esc(b.not) + "</small>" : "") + "</span>";
    ac.setAttribute("aria-label", b.bas + "–" + (b.bit || "") + ", " + kategoriOf(b.kategori).ad + ": " + b.metin +
        (b.tekrarli ? ", her hafta" : "") + (b.tamam ? ", bitti" : "") + (b.not ? ", not: " + b.not : "") + ". Düzenle");
    s.append(ac, tikYap(anahtar, b));
    return s;
}
// İki iş arasındaki boşluk da dokunulur: o saate yeni iş açar.
function boslukSatiri(gun, bas, bit) {
    const sure = veri.ayarlar.varsayilanSure || 60;
    const s = dugmeYap("bosluk-satiri", "", () => pencereAc(null, gun, dakToSaat(bas), dakToSaat(Math.min(bas + sure, bit))));
    s.innerHTML = "<span>" + simge("arti") + "</span>" + sureMetni(bit - bas) + " boş";
    s.setAttribute("aria-label", dakToSaat(bas) + "–" + dakToSaat(bit) + " boş. Buraya iş ekle");
    return s;
}

function gunCiz(ic, s) {
    const anahtar = bakilanAnahtar(), bugun = bugunMu(), dk = simdiDk();
    const hepsi = gorunenler(anahtar, seciliGun);
    ic.className = "akis";
    ic.dataset.icerik = "";
    ic.innerHTML = "";
    const gecen = bugun ? hepsi.filter(b => bitisDk(b) <= dk) : [];
    const kalan = hepsi.filter(b => !gecen.includes(b) && !(s && s.b && s.b.id === b.id));

    let onceki = bugun ? Math.max(dk, s && s.b && s.tur === "simdi" ? bitisDk(s.b) : 0) : null;
    if (bugun && onceki !== null) onceki = Math.ceil(onceki / 5) * 5;
    for (const b of kalan) {
        const bas = dakika(b.bas);
        // Öne çıkan "sırada" işi listede yok; onun yerini boş sanma.
        const araDolu = s && s.b && dakika(s.b.bas) < bas && bitisDk(s.b) > (onceki || 0);
        if (araDolu) onceki = Math.max(onceki, bitisDk(s.b));
        if (onceki !== null && bas - onceki >= 45) ic.append(boslukSatiri(seciliGun, onceki, bas));
        ic.append(isSatiri(anahtar, b, bugun && bas <= dk));
        onceki = Math.max(onceki || 0, bitisDk(b));
    }
    if (!bugun && !hepsi.length) {
        const bos = yap("div", "gun-bos");
        const ilk = dakToSaat(16 * 60), son = dakToSaat(16 * 60 + (veri.ayarlar.varsayilanSure || 60));
        bos.append(yap("strong", "", GUN_ADLARI[seciliGun] + " boş"), yap("p", "", "Yazdığın iş bu güne eklenir."),
            dugmeYap("birincil", "İş ekle", () => pencereAc(null, seciliGun, ilk, son)));
        ic.append(bos);
    }
    if (gecen.length) {
        const g = yap("details", "gecen");
        g.open = gecmisAcik ?? (genisMi() || (s && s.tur === "bitti"));
        const biten = gecen.filter(b => b.tamam).length;
        const bas = yap("summary", "", "Geride kalan " + gecen.length + " iş");
        bas.append(yap("small", "", biten === gecen.length ? "hepsi bitti" : biten + " bitti"));
        g.append(bas, ...gecen.map(b => isSatiri(anahtar, b)));
        bas.onclick = () => { gecmisAcik = !g.open; };
        ic.append(g);
    }
}

// ---------- Hafta, telefonda: yedi satır, her satırda günün şeridi ----------
// Şerit 06:00 ile 24:00 arasını gösterir; dolu yerler türün rengindedir.
function haftaListesiCiz(ic) {
    const anahtar = bakilanAnahtar(), bugunMetni = new Date().toDateString();
    ic.className = "hafta-listesi";
    ic.dataset.icerik = "";
    ic.innerHTML = "";
    const yuzde = (d) => Math.max(0, Math.min(100, (d - 360) / 1080 * 100));
    for (let gun = 0; gun < 7; gun++) {
        const t = gunTarihi(gun), isler = gorunenler(anahtar, gun), bugun = t.toDateString() === bugunMetni;
        const s = dugmeYap("hafta-gunu" + (bugun ? " bugun" : ""), "", () => {
            seciliGun = gun;
            gorunum = "bugun";
            ciz();
            el("govde").scrollTop = 0;
            kaydir("takvimIc", 1);
        });
        const biten = isler.filter(b => b.tamam).length;
        s.innerHTML = "<span class='hg-ad'><b>" + GUN_KISA[gun] + "</b>" + t.getDate() + "</span><span class='hg-orta'><span class='hg-isler'>" +
            (isler.length ? isler.map(b => esc(b.metin)).join(", ") : "Boş") + "</span><span class='hg-serit'>" +
            isler.map(b => "<i style='left:" + yuzde(dakika(b.bas)) + "%;width:" + Math.max(1.5, yuzde(bitisDk(b)) - yuzde(dakika(b.bas))) + "%;background:" + kategoriOf(b.kategori).renk + "'></i>").join("") +
            (bugun ? "<u style='left:" + yuzde(simdiDk()) + "%'></u>" : "") + "</span></span>" +
            "<span class='hg-sayi'>" + (isler.length ? biten + "/" + isler.length : "") + "</span>";
        s.setAttribute("aria-label", GUN_ADLARI[gun] + " " + tarihMetni(t) + (bugun ? ", bugün" : "") + ": " +
            (isler.length ? isler.length + " iş, " + biten + " bitti" : "boş") + ". Günü aç");
        ic.append(s);
    }
}

// ---------- Hafta, geniş ekranda: saat çizelgesi ----------
// Çakışan işleri yan yana dizer.
function yerlesimHesapla(bloklar) {
    const sonuc = {};
    let aktif = [], kume = [], kumeSutun = 0;
    const kumeKapat = () => {
        for (const k of kume) sonuc[k.id].toplam = kumeSutun;
        kume = []; kumeSutun = 0;
    };
    for (const b of bloklar) {
        const bas = dakika(b.bas), bit = bitisDk(b);
        aktif = aktif.filter(a => a.bitDak > bas);
        if (aktif.length === 0) kumeKapat();
        const dolu = aktif.map(a => sonuc[a.id].sutun);
        let sutun = 0;
        while (dolu.includes(sutun)) sutun++;
        sonuc[b.id] = { sutun };
        aktif.push({ id: b.id, bitDak: bit });
        kume.push(b);
        kumeSutun = Math.max(kumeSutun, sutun + 1);
    }
    kumeKapat();
    return sonuc;
}

function cizelgeCiz(ic) {
    const anahtar = bakilanAnahtar(), bugunMetni = new Date().toDateString();
    const kutu = el("takvimKutu"), eskiKaydirma = ilkCizelge ? null : kutu.scrollTop;
    ic.className = "cizelge";
    delete ic.dataset.icerik;
    ic.innerHTML = "";
    ic.append(yap("div", "kose"));
    for (let gun = 0; gun < 7; gun++) {
        const t = gunTarihi(gun);
        const b = yap("div", "gun-baslik-hucre" + (t.toDateString() === bugunMetni ? " bugun" : ""));
        b.append(yap("b", "", GUN_KISA[gun]), yap("span", "", String(t.getDate())));
        ic.append(b);
    }
    const boy = (24 * SAAT_YUKSEKLIK) + "px";
    const saatler = yap("div", "saat-sutunu");
    saatler.style.height = boy;
    for (let s = 1; s < 24; s++) {
        const e = yap("div", "saat-etiket", String(s).padStart(2, "0") + ":00");
        e.style.top = (s * SAAT_YUKSEKLIK) + "px";
        saatler.append(e);
    }
    ic.append(saatler);
    for (let gun = 0; gun < 7; gun++) {
        const bugun = gunTarihi(gun).toDateString() === bugunMetni;
        const sutun = yap("div", "gun-sutunu" + (bugun ? " bugun" : ""));
        sutun.dataset.gun = gun;
        sutun.style.height = boy;
        sutun.style.backgroundSize = "100% " + SAAT_YUKSEKLIK + "px";
        sutun.onclick = (e) => {
            if (e.target !== sutun) return;
            const basDak = Math.floor(e.offsetY / (SAAT_YUKSEKLIK / 2)) * 30;
            pencereAc(null, gun, dakToSaat(basDak), dakToSaat(Math.min(basDak + (veri.ayarlar.varsayilanSure || 60), 1439)));
        };
        const bloklar = gorunenler(anahtar, gun), yerlesim = yerlesimHesapla(bloklar);
        for (const b of bloklar) sutun.append(blokElemaniYap(b, yerlesim[b.id], anahtar));
        if (bugun) {
            const cizgi = yap("div", "simdi-cizgi");
            cizgi.style.top = (simdiDk() / 60 * SAAT_YUKSEKLIK) + "px";
            sutun.append(cizgi);
        }
        ic.append(sutun);
    }
    // Açılışta sabah 7 üstte; akşam geç açılırsa şimdi çizgisi görünecek kadar aşağıda.
    if (eskiKaydirma !== null) kutu.scrollTop = eskiKaydirma;
    else kutu.scrollTop = Math.max(6.7, simdiDk() / 60 - 12) * SAAT_YUKSEKLIK;
    ilkCizelge = false;
}

// Blok = iki kardeş öğe: işi açan düğme ve "bitti" kutusu. Eskiden kutu
// düğmenin İÇİNDEYDİ; ekran okuyucu onu göstermeyebiliyordu (01.09.2026 notu).
function blokElemaniYap(b, yer, anahtar) {
    const basDak = dakika(b.bas), bitDak = Math.max(bitisDk(b), basDak + 15), sure = bitDak - basDak;
    const kutu = yap("div", "blok" + (b.tamam ? " tamam" : "") + (sure < 65 ? " alcak" : ""));
    kutu.dataset.id = b.id;
    kutu.style.top = (basDak / 60 * SAAT_YUKSEKLIK) + "px";
    kutu.style.height = (sure / 60 * SAAT_YUKSEKLIK - 2) + "px";
    kutu.style.width = "calc(" + (100 / yer.toplam) + "% - 4px)";
    kutu.style.left = "calc(" + (100 / yer.toplam * yer.sutun) + "% + 2px)";
    kutu.style.setProperty("--renk", kategoriOf(b.kategori).renk);

    const ac = yap("div", "blok-ac");
    ac.tabIndex = 0;
    ac.setAttribute("role", "button");
    ac.title = b.metin + ", " + b.bas + "–" + b.bit + (b.not ? "\n" + b.not : "");
    ac.innerHTML = "<span class='blok-ad'>" + esc(b.metin) + "</span>" + (sure < 65 ? "" : "<span class='blok-saat'>" + b.bas + "–" + b.bit +
        (b.tekrarli ? simge("tekrar", "mini") : "") + "</span>") + (b.not && sure >= 100 ? "<span class='blok-saat'>" + esc(b.not) + "</span>" : "");
    ac.setAttribute("aria-label", GUN_ADLARI[b.gun] + " " + b.bas + "–" + b.bit + ", " + kategoriOf(b.kategori).ad + ": " + b.metin +
        (b.tekrarli ? ", her hafta tekrar ediyor" : "") + (b.tamam ? ", bitti" : "") + ". Enter düzenle, Delete sil, oklarla taşı.");
    ac.addEventListener("keydown", (e) => blokTusu(e, b, anahtar));

    const tutamac = yap("div", "uzat-tutamac");
    ac.addEventListener("mousedown", (e) => { if (e.button === 0) surukleBaslat(e, b, kutu, "tasi"); });
    tutamac.addEventListener("mousedown", (e) => { if (e.button === 0) surukleBaslat(e, b, kutu, "uzat"); });
    kutu.append(ac, tutamac, tikYap(anahtar, b));
    return kutu;
}

// Klavye: Enter/Boşluk aç · Delete sil · ↑↓ 15 dk taşı · ←→ gün taşı · Shift+↑↓ süre.
function blokTusu(e, b, anahtar) {
    if (e.target !== e.currentTarget) return;
    tazele();   // başka sekme bu işi değiştirmiş olabilir: eski metinle yazma
    const tam = blokBul(anahtar, b.id);
    if (!tam) return;
    const bitir = () => { e.preventDefault(); e.stopPropagation(); };

    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { bitir(); pencereAc(b.id); return; }
    if (e.key === "Delete" || e.key === "Backspace") {
        bitir();
        if (tam.tekrarli && !confirm("Bu iş her hafta tekrar ediyor. Tamamen silinsin mi?")) return;
        blokSil(anahtar, b.id);
        bildirimGoster("Silindi: " + tam.metin);
        ciz();
        const kutu = el("takvimKutu");      // silinen işin odağı boşta kalmasın
        kutu.tabIndex = -1;
        kutu.focus();
        return;
    }
    if (tam.gun < 0 || !tam.bas || !tam.bit) return;
    const basDak = dakika(tam.bas), bitDak = dakika(tam.bit), sure = bitDak - basDak;
    let yeniGun = tam.gun, yeniBas = basDak, yeniBit = bitDak;
    const dikey = e.key === "ArrowDown" ? 15 : e.key === "ArrowUp" ? -15 : 0;
    if (e.shiftKey && dikey) yeniBit = Math.max(basDak + 15, Math.min(1440, bitDak + dikey));
    else if (dikey) {
        yeniBas = Math.max(0, Math.min(1440 - sure, basDak + dikey));
        yeniBit = yeniBas + sure;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") yeniGun = Math.max(0, Math.min(6, tam.gun + (e.key === "ArrowRight" ? 1 : -1)));
    else return;
    bitir();
    if (yeniGun === tam.gun && yeniBas === basDak && yeniBit === bitDak) return;
    blokGuncelle(anahtar, b.id, { gun: yeniGun, bas: dakToSaat(yeniBas), bit: dakToSaat(yeniBit),
        metin: tam.metin, kategori: tam.kategori, not: tam.not || "" }, tam.tekrarli);
    ciz();
    bildirimGoster(GUN_ADLARI[yeniGun] + " " + dakToSaat(yeniBas) + "–" + dakToSaat(yeniBit) + ": " + tam.metin);
    blogaOdaklan(b.id);
}
// ciz() bütün işleri yeniden yaratır; odak aynı işin yeni öğesine döner.
function blogaOdaklan(id) {
    const yeni = document.querySelector('.blok[data-id="' + id + '"] .blok-ac, .is[data-id="' + id + '"] .is-ac');
    if (yeni) yeni.focus();
}

// Fareyle taşı (15 dk adım), alt kenardan uzat. Az oynadıysa tıklamadır.
let surukleme = null;
function surukleBaslat(e, blok, kutu, tur) {
    const tam = blokBul(bakilanAnahtar(), blok.id);
    if (!tam) return;
    surukleme = { tur, kutu, id: blok.id, y: e.clientY, x: e.clientX, basDak: dakika(tam.bas), bitDak: bitisDk(tam),
        gun: tam.gun, yeniGun: tam.gun, yeniBas: dakika(tam.bas), yeniBit: bitisDk(tam), tasindi: false };
    e.preventDefault();
}
document.addEventListener("mousemove", (e) => {
    if (!surukleme) return;
    const s = surukleme, dy = e.clientY - s.y, dx = e.clientX - s.x;
    if (!s.tasindi && Math.abs(dy) < 5 && Math.abs(dx) < 5) return;
    s.tasindi = true;
    s.kutu.classList.add("suruklenen");
    const fark = Math.round(dy / SAAT_YUKSEKLIK * 60 / 15) * 15, sure = s.bitDak - s.basDak;
    if (s.tur === "tasi") {
        for (const sutun of document.querySelectorAll(".gun-sutunu")) {
            const r = sutun.getBoundingClientRect();
            if (e.clientX >= r.left && e.clientX < r.right) {
                s.yeniGun = Number(sutun.dataset.gun);
                if (sutun !== s.kutu.parentElement) sutun.append(s.kutu);
                break;
            }
        }
        s.yeniBas = Math.max(0, Math.min(1440 - sure, s.basDak + fark));
        s.yeniBit = s.yeniBas + sure;
        s.kutu.style.top = (s.yeniBas / 60 * SAAT_YUKSEKLIK) + "px";
    } else {
        s.yeniBit = Math.max(s.basDak + 15, Math.min(1440, s.bitDak + fark));
        s.kutu.style.height = ((s.yeniBit - s.basDak) / 60 * SAAT_YUKSEKLIK - 2) + "px";
    }
});
document.addEventListener("mouseup", () => {
    if (!surukleme) return;
    const s = surukleme;
    surukleme = null;
    s.kutu.classList.remove("suruklenen");
    if (!s.tasindi) {
        blogaOdaklan(s.id);
        acaniKaydet();
        pencereAc(s.id);
        cizimBorcunuOde();      // sürüklerken ertelenen tazeleme varsa
        return;
    }
    // Sürükleme yalnız YER değiştirir; metin, tür ve not diskteki hâlinden alınır.
    tazele();
    const simdiki = blokBul(bakilanAnahtar(), s.id);
    if (!simdiki) {
        bildirimGoster("Bu iş başka sekmede silinmiş, taşınmadı.");
        ciz();
        return;
    }
    const uzat = s.tur === "uzat";
    blokGuncelle(bakilanAnahtar(), s.id, { gun: uzat ? s.gun : s.yeniGun, bas: dakToSaat(uzat ? s.basDak : s.yeniBas), bit: dakToSaat(s.yeniBit),
        metin: simdiki.metin, kategori: simdiki.kategori, not: simdiki.not || "" }, simdiki.tekrarli);
    ciz();
});

// ---------- İş penceresi (ekle / düzenle) ----------
const kaplama = el("kaplama");
let pencereIlkHali = null;  // düzenlenen işin pencere açıldığı andaki hâli
// "bitti" işareti bilerek yok: öteki sekmede tik atmak düzenlemeyle çakışmaz.
function blokOzu(b) {
    return JSON.stringify([b.gun, b.bas, b.bit, b.metin, b.kategori, b.not || "", !!b.tekrarli]);
}

function pencereAc(id, gun, bas, bit, hafta) {
    duzenlenenId = id;
    duzenlenenHafta = hafta || bakilanAnahtar();
    const b = id ? blokBul(duzenlenenHafta, id) : null;
    if (id && !b) {
        bildirimGoster("Bu iş başka sekmede silinmiş.");
        ciz();
        return;
    }
    pencereIlkHali = b ? blokOzu(b) : null;
    el("pencereBaslik").textContent = b ? "İşi düzenle" : "Yeni iş";
    el("mBaslik").value = b ? b.metin : "";
    el("mGun").value = b ? b.gun : gun;
    el("mBas").value = b ? b.bas : bas;
    el("mBit").value = b ? (b.bit || "") : bit;
    el("mKategori").value = b ? b.kategori : "ders";
    el("mNot").value = b ? (b.not || "") : "";
    el("mTekrar").checked = !!(b && b.tekrarli);   // yeni iş bir kerelik: yazı kutusuyla aynı kural
    el("mEkler").hidden = !b;
    sonBas = dakika(el("mBas").value);
    kaplama.classList.remove("gizli");
    // Düzenlerken telefonda klavye açılıp pencereyi örtmesin; yeni işte yazmaya hazır.
    if (!b || genisMi()) el("mBaslik").focus();
}
// Başlangıç değişince bitiş aynı süreyle kayar; saati iki kez yazmak gerekmez.
let sonBas = null;
el("mBas").addEventListener("change", () => {
    const yeni = dakika(el("mBas").value), bit = dakika(el("mBit").value);
    if (yeni !== null && sonBas !== null && bit !== null && bit > sonBas) el("mBit").value = dakToSaat(yeni + bit - sonBas);
    sonBas = yeni;
});

// Yazılı emek atılmadan önce sorulur: bu sekme hâlâ yazabiliyor mu?
function yazilabilirMi() {
    tazele();
    if (!surumEski) return true;
    alert("Kaydedilmedi: Planlayıcının yeni sürümü başka sekmede açıldı. " +
          "Yazdığını kopyala, sonra sayfayı yenile.");
    return false;
}
function pencereKapat() { kaplama.classList.add("gizli"); }
function pencereBilgisi() {
    return { gun: Number(el("mGun").value), bas: el("mBas").value, bit: el("mBit").value,
        metin: el("mBaslik").value, kategori: el("mKategori").value, not: el("mNot").value.trim() };
}
function pencereGecerliMi(bilgi) {
    const sorun = !bilgi.metin.trim() ? ["Ne yapacağını yaz.", "mBaslik"]
        : !bilgi.bas || !bilgi.bit ? ["Başlangıç ve bitiş saatini seç.", bilgi.bas ? "mBit" : "mBas"]
        : dakika(bilgi.bit) <= dakika(bilgi.bas) ? ["Bitiş, başlangıçtan sonra olmalı.", "mBit"] : null;
    if (!sorun) return true;
    alert(sorun[0]);
    el(sorun[1]).focus();
    return false;
}

el("mIptal").onclick = pencereKapat;
kaplama.onclick = (e) => { if (e.target === kaplama) pencereKapat(); };
el("mBaslik").addEventListener("keydown", (e) => { if (e.key === "Enter") el("mKaydet").click(); });

el("mKaydet").onclick = () => {
    if (!yazilabilirMi()) return;
    const bilgi = pencereBilgisi(), hafta = duzenlenenHafta;
    if (!pencereGecerliMi(bilgi)) return;
    const herHafta = el("mTekrar").checked;
    if (duzenlenenId) {
        // Pencere açıkken başka sekme aynı işe dokunduysa SOR. Vazgeçilirse
        // pencere açık kalır, yazılan durur.
        tazele();
        const simdiki = blokBul(hafta, duzenlenenId);
        if (!simdiki) {
            if (!confirm("Bu iş sen düzenlerken başka sekmede silindi. Yazdıkların yeni iş olarak eklensin mi?")) return;
            blokEkle(hafta, bilgi, herHafta);
        } else {
            if (blokOzu(simdiki) !== pencereIlkHali &&
                !confirm("Bu iş sen düzenlerken başka sekmede değişti (" + simdiki.metin + ", " +
                         simdiki.bas + "–" + simdiki.bit + "). Senin yazdıkların geçerli olsun mu?")) return;
            blokGuncelle(hafta, duzenlenenId, bilgi, herHafta);
        }
    } else blokEkle(hafta, bilgi, herHafta);
    pencereKapat();
    ciz();
    bildirimGoster("Kaydedildi: " + (herHafta ? "her hafta " : "") + GUN_ADLARI[bilgi.gun] + " " + bilgi.bas + "–" + bilgi.bit + ", " + bilgi.metin.trim());
};
el("mKopyala").onclick = () => {
    if (!yazilabilirMi()) return;
    const bilgi = pencereBilgisi();
    if (!pencereGecerliMi(bilgi)) return;
    blokEkle(duzenlenenHafta, bilgi, el("mTekrar").checked);
    pencereKapat();
    ciz();
    bildirimGoster("Kopyalandı: " + bilgi.metin.trim());
};
el("mSil").onclick = () => {
    tazele();
    const b = blokBul(duzenlenenHafta, duzenlenenId);
    if (b && b.tekrarli && !confirm("Bu iş her hafta tekrar ediyor. Tamamen silinsin mi?")) return;
    blokSil(duzenlenenHafta, duzenlenenId);
    pencereKapat();
    ciz();
    if (b) bildirimGoster("Silindi: " + b.metin);
};
el("mOdak").onclick = () => {
    const b = blokBul(duzenlenenHafta, duzenlenenId);
    pencereKapat();
    odakAc(b ? b.metin : "Odak");
};

// ---------- Pencerelerin ortak davranışı: Esc, odak, arka plan ----------
// Esc = arka plana tıklamak: her pencere kendi kapanış yolunu kullanır.
// Odak sayacının arka plan kapanışı yok: çalışan sayacı kazara bir tuş bitirmesin.
document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const acik = document.querySelectorAll(".kaplama:not(.gizli)");
    if (acik.length) acik.forEach((k) => k.click());
    else if (sayfadaMi()) sayfaKapat();
});
// "Açan", tıklama ya da tuş anında odakta olan öğedir (focusin arka sekmede gelmiyor).
let pencereDisiSonOdak = null;
function acaniKaydet() {
    const a = document.activeElement;
    if (!a || a === document.body) pencereDisiSonOdak = null;
    else if (!a.closest(".kaplama")) pencereDisiSonOdak = a;
}
document.addEventListener("click", acaniKaydet, true);
document.addEventListener("keydown", acaniKaydet, true);
const pencereAcan = new Map();
function arkaPlaniAyarla() {
    const acik = !!document.querySelector(".kaplama:not(.gizli)");
    for (const c of document.body.children) {
        if (!c.classList.contains("kaplama") && c.id !== "bildirim") c.inert = acik;
    }
}
document.querySelectorAll(".kaplama").forEach((k) => {
    new MutationObserver(() => {
        const acik = !k.classList.contains("gizli");
        arkaPlaniAyarla();
        geriEsitle();
        if (acik && !pencereAcan.has(k)) {
            pencereAcan.set(k, pencereDisiSonOdak);
            if (!k.contains(document.activeElement)) {
                const p = k.querySelector(".pencere");
                p.tabIndex = -1;
                p.focus();
            }
        } else if (!acik && pencereAcan.has(k)) {
            let acan = pencereAcan.get(k);
            pencereAcan.delete(k);
            // Kaydetmek ekranı yeniden çizer: açan iş satırı yok olduysa yenisine dön.
            const is = acan && !acan.isConnected && acan.closest("[data-id]");
            if (is) { blogaOdaklan(is.dataset.id); return; }
            const odakKayip = !document.activeElement || document.activeElement === document.body
                || k.contains(document.activeElement);
            if (odakKayip && acan && acan.isConnected && !acan.closest(".kaplama.gizli")) acan.focus();
        }
    }).observe(k, { attributes: true, attributeFilter: ["class"] });
});

// Telefonun "geri" hareketi uygulamadan çıkmak yerine açık pencereyi,
// alt sayfayı ya da bölümü kapatır; açılış ekranındayken çıkar.
let geriVar = false, geriYoksay = false;
const geriCalisir = window.top === window;
function geriGerekMi() {
    return !!document.querySelector(".kaplama:not(.gizli)") || (!genisMi() && (digerAcik || gorunum !== "bugun" || !bugunMu()));
}
function geriEsitle() {
    if (!geriCalisir || geriYoksay) return;   // önceki geri adımı bitmeden yenisi istenirse sayfadan çıkılırdı
    const gerek = geriGerekMi();
    if (gerek && !geriVar) { geriVar = true; history.pushState({ plan: 1 }, ""); }
    else if (!gerek && geriVar) { geriVar = false; geriYoksay = true; history.back(); }
}
window.addEventListener("popstate", () => {
    if (geriYoksay) { geriYoksay = false; geriEsitle(); return; }
    geriVar = false;
    const acik = document.querySelectorAll(".kaplama:not(.gizli)");
    if (acik.length) acik.forEach((k) => k.click());
    else if (sayfadaMi()) sayfaKapat();
    else if (!genisMi()) { bugundeyim(); bolumAc("bugun"); }
    geriEsitle();
});

// ---------- Hızlı ekleme: yaz ya da söyle ----------
// Konuşur gibi yazılanı çekirdeğin anladığı biçime getirir:
// "salı saat 16'da dişçi" -> "salı 16 dişçi", "16 ile 17 arası" -> "16-17".
function sozuDuzelt(m) {
    return m.replace(/(\d)\s*['’](?:da|de|ta|te|dan|den|tan|ten|ya|ye|a|e)(?![\p{L}])/giu, "$1")
        // kesme işareti olmadan: "21de kitap oku", "16.00 da dişçi", "16 dan 17 ye kadar"
        .replace(/((?:^|\s)\d{1,2}(?:[.:]\d{2})?)\s?(?:dan|den|tan|ten|da|de|ta|te|ya|ye)(?![\p{L}])/giu, "$1")
        .replace(/(\d)\s+kadar(?![\p{L}])/giu, "$1")
        .replace(/(^|\s)saat\s+(?=\d)/giu, "$1")
        .replace(/(\d{1,2}(?:[.:]\d{2})?)\s+(?:ile|ve)\s+(\d{1,2}(?:[.:]\d{2})?)\s+aras[ıi](?:nda)?(?![\p{L}])/giu, "$1-$2")
        .replace(/(\d{1,2})\s*[-–]\s*(\d{1,2})/g, "$1-$2")
        .replace(/(^|\s)(\d{1,2})\s+buçuk(?:ta)?(?![\p{L}])/giu, "$1$2:30");
}

// Yazının nereye gideceğini, EKLEMEDEN bulur; önizleme ve ekleme aynı yolu kullanır.
// Neden eklenemedi: bitişi başlangıcından önce olan aralık ayrı söylenir (gece yarısını geçen iş).
function hizliSebep(metin) {
    const a = sozuDuzelt(metin).match(/(?:^|\s)(\d{1,2})(?:[.:](\d{2}))?-(\d{1,2})(?:[.:](\d{2}))?(?=\s|$)/);
    if (a && +a[3] * 60 + +(a[4] || 0) <= +a[1] * 60 + +(a[2] || 0)) return "Bitiş başlangıçtan önce. Gece yarısını geçen işi iki güne böl.";
    return "";
}
function hizliCoz(metin) {
    const m = sozuDuzelt(metin), bugunGun = bugunNo();
    const sonuc = hizliAyristir(m, bugunGun);
    if (!sonuc) return null;
    // Gün akışında başka bir güne bakarken gün yazılmadıysa iş o güne gider.
    // Gün yazılıp yazılmadığı, ayrıştırıcıyı iki ayrı günle çağırınca anlaşılır.
    if (gorunum === "bugun" && !digerAcik && !bugunMu() && sonuc.gun >= 0 && sonuc.haftaOfset === null &&
        hizliAyristir(m, (bugunGun + 1) % 7).gun !== sonuc.gun) sonuc.gun = seciliGun;
    const hafta = hizliHafta(sonuc, digerAcik ? haftaAnahtari(new Date()) : bakilanAnahtar());
    return { sonuc, hafta };
}
function isTarihi(hafta, gun) {     // "2026-W53", 1 -> tarih
    const t = new Date();
    for (let i = -60; i < 60; i++) {
        const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 7 * i);
        if (haftaAnahtari(d) === hafta) { const p = haftaBaslangici(d); p.setDate(p.getDate() + gun); return p; }
    }
    return null;
}
function gunSozu(hafta, gun) {
    const t = isTarihi(hafta, gun);
    if (!t) return GUN_ADLARI[gun];
    const fark = Math.round((t.setHours(12, 0, 0, 0) - new Date().setHours(12, 0, 0, 0)) / 86400000);
    return (fark === 0 ? "Bugün" : fark === 1 ? "Yarın" : GUN_ADLARI[gun]) + ", " + tarihMetni(t) + (fark < 0 ? " (geçti)" : "");
}

function onizle() {
    const kutu = el("onizleme"), metin = el("hizliGiris").value;
    const dolu = !!metin.trim();
    document.querySelector(".hizli-serit").classList.toggle("dolu", dolu);
    kutu.hidden = !dolu;
    if (!dolu) return;
    const c = hizliCoz(metin);
    kutu.classList.toggle("bekliyor", !c);
    if (!c) { kutu.textContent = hizliSebep(metin) || "Ne yapacağını da yaz. Örnek: salı 16-17 matematik"; return; }
    const s = c.sonuc;
    kutu.innerHTML = "<span class='is-im' style='--renk:" + kategoriOf(s.kategori).renk + "'>" + kategoriSimge(s.kategori) + "</span><span><b>" +
        esc(s.metin) + "</b>" + (s.gun < 0 ? "Boş vakitte listesine, saat yok"
        : (s.herHafta ? "Her " + GUN_ADLARI[s.gun].toLocaleLowerCase("tr") : gunSozu(c.hafta, s.gun)) + " · " + s.bas + "–" + s.bit) + "</span>";
}
el("hizliGiris").addEventListener("input", onizle);

function hizliEkle() {
    const giris = el("hizliGiris");
    tazele();
    const c = hizliCoz(giris.value);
    if (!c) {
        bildirimGoster(giris.value.trim() ? hizliSebep(giris.value) || "Anlayamadım. Örnek: salı 16-17 matematik" : "Önce yaz. Örnek: salı 16-17 matematik");
        giris.focus();
        return;
    }
    if (surumEski) { bildirimGoster(""); return; }   // kutudaki yazı silinmesin
    const s = c.sonuc, id = blokEkle(c.hafta, s, s.herHafta);
    giris.value = "";
    onizle();
    if (!genisMi()) giris.blur();                    // klavye insin, eklenen iş görünsün
    ciz();
    const yer = s.gun === -1 ? "Boş vakitte listesine" : s.herHafta ? "Her " + GUN_ADLARI[s.gun].toLocaleLowerCase("tr") + " " + s.bas : gunSozu(c.hafta, s.gun) + " " + s.bas;
    bildirimGoster("Eklendi: " + s.metin + ". " + yer, s.gun === -1 ? null : "Düzelt", () => pencereAc(id, 0, "", "", c.hafta));
}
el("hizliEkleBtn").onclick = hizliEkle;
el("hizliEkleBtn").addEventListener("pointerdown", (e) => e.preventDefault());  // klavye önce kapanıp düğmeyi kaydırmasın
el("hizliGiris").addEventListener("keydown", (e) => { if (e.key === "Enter") hizliEkle(); });

function yaziOnerileriniDoldur() {
    const oneriler = yaziOnerileri();
    el("hizliOneriler").innerHTML = "";
    for (const oneri of oneriler) {
        const secenek = yap("option");
        secenek.value = oneri;
        el("hizliOneriler").append(secenek);
    }
}
el("hizliGiris").addEventListener("focus", yaziOnerileriniDoldur);

const SesTanima = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SesTanima) {
    let dinleyen = null;
    const mik = el("mikrofonBtn");
    mik.onclick = () => {
        if (dinleyen) { dinleyen.stop(); return; }
        const tanima = new SesTanima();
        tanima.lang = "tr-TR";
        tanima.interimResults = true;                // söylenen anında kutuda görünsün
        let son = "";
        tanima.onresult = (e) => {
            son = Array.from(e.results).map(r => r[0].transcript).join(" ").replace(/\s+/g, " ").trim();
            el("hizliGiris").value = son;
            onizle();
        };
        tanima.onerror = (e) => {
            if (e.error !== "aborted") bildirimGoster(e.error === "not-allowed" || e.error === "service-not-allowed"
                ? "Mikrofon izni kapalı. Tarayıcı ayarından açabilirsin."
                : e.error === "network" ? "Söyleyerek ekleme internet ister." : "Duyamadım, tekrar dener misin?");
        };
        tanima.onend = () => {
            dinleyen = null;
            mik.classList.remove("dinliyor");
            mik.setAttribute("aria-label", "Söyleyerek ekle");
            if (son) { bildirimGoster("Doğruysa Ekle'ye dokun."); el("hizliEkleBtn").focus({ preventScroll: true }); }
        };
        dinleyen = tanima;
        mik.classList.add("dinliyor");
        mik.setAttribute("aria-label", "Dinlemeyi durdur");
        try { tanima.start(); } catch (e) { tanima.onend(); return; }
        bildirimGoster("Dinliyorum. Örnek: yarın 16 matematik");
    };
} else {
    el("mikrofonBtn").hidden = true;
    document.querySelector(".hizli-serit").classList.add("sessiz");
}

el("yeniBlokBtn").onclick = () => {
    // Bakılan gün, önümüzdeki tam saat; geç olduysa 16:00.
    const gun = gorunum === "bugun" ? seciliGun : bugunNo();
    const saat = bugunMu() && simdiDk() < 21 * 60 ? (Math.floor(simdiDk() / 60) + 1) * 60 : 16 * 60;
    pencereAc(null, gun, dakToSaat(saat), dakToSaat(saat + (veri.ayarlar.varsayilanSure || 60)));
};

// ---------- Bildirim ----------
// Tek geri bildirim yeri; ekran okuyucu da buradan duyar (role="status").
function bildirimGoster(mesaj, eylem, islev) {
    let kutu = el("bildirim");
    if (!kutu) {
        kutu = yap("div");
        kutu.id = "bildirim";
        kutu.setAttribute("role", "status");
        kutu.setAttribute("aria-live", "polite");
        kutu.setAttribute("aria-atomic", "true");
        document.body.append(kutu);
    }
    // Sürümü eskiyen sekme yazmıyor: "eklendi" demek yalan olurdu.
    kutu.textContent = "";
    kutu.append(yap("span", "", surumEski ? "Kaydedilmedi. Önce sayfayı yenile." : mesaj));
    if (eylem && !surumEski) kutu.append(dugmeYap("", eylem, () => { kutu.classList.remove("acik"); islev(); }));
    kutu.classList.add("acik");
    clearTimeout(kutu._zaman);
    kutu._zaman = setTimeout(() => kutu.classList.remove("acik"), eylem ? 5000 : 3000);
}
// Depolama kapalıysa KALICI uyarı: bütün gün plan yazıp hiçbirinin
// kaydedilmediğini kapatınca öğrenmek, çökmekten kötüdür.
function depolamaUyarisiGoster() {
    if (el("depoUyari")) return;
    const bar = yap("div", "", "Tarayıcı bu sayfada kayıt tutmaya izin vermiyor. Uygulama çalışır ama " +
        "YAZDIKLARIN KAYDEDİLMEZ, sekmeyi kapatınca kaybolur. (Gizli sekme ya da site verisi engeli olabilir.)");
    bar.id = "depoUyari";
    bar.setAttribute("role", "alert");
    document.body.prepend(bar);
}
function kaliciUyari(id, metin, dugmeMetni, islev) {
    let bar = el(id);
    if (!bar) {
        bar = yap("div", "kalici-uyari");
        bar.id = id;
        bar.setAttribute("role", "alert");
        document.body.prepend(bar);
    }
    bar.textContent = metin + " ";
    bar.append(dugmeYap("", dugmeMetni, () => islev(bar)));
}

// ---------- Günümü planla ----------
const checkinKaplama = el("checkinKaplama");
function checkinAc() {
    const simdi = new Date(), saat = simdi.getHours();
    el("checkinBaslik").textContent = saat < 12 ? "Günaydın" : saat < 18 ? "İyi günler" : "İyi akşamlar";
    el("checkinDurum").textContent = sade(gunlukBrifing(haftaAnahtari(simdi), bugunNo(), simdiDk()));
    const cipKap = el("ckCipler");
    cipKap.innerHTML = "";
    for (const oneri of yaziOnerileri().slice(0, 8)) {
        const cip = dugmeYap("yazi-cip", "", () => {
            const kutu = el("checkinGorevler");
            kutu.value = (kutu.value ? kutu.value.replace(/\n?$/, "\n") : "") + oneri;
        });
        cip.innerHTML = simge("arti", "mini") + esc(oneri);
        cipKap.append(cip);
    }
    checkinKaplama.classList.remove("gizli");
    if (genisMi()) el("checkinGorevler").focus();
}
for (const cip of document.querySelectorAll(".enerji")) {
    cip.setAttribute("aria-pressed", String(cip.classList.contains("secili")));
    cip.onclick = () => document.querySelectorAll(".enerji").forEach(c => {
        c.classList.toggle("secili", c === cip);
        c.setAttribute("aria-pressed", String(c === cip));
    });
}
el("checkinBtn").onclick = checkinAc;
el("checkinGec").onclick = () => {
    checkinKaydet();
    checkinKaplama.classList.add("gizli");
};
checkinKaplama.onclick = (e) => { if (e.target === checkinKaplama) checkinKaplama.classList.add("gizli"); };
el("checkinPlanla").onclick = () => {
    if (!yazilabilirMi()) return;
    const satirlar = el("checkinGorevler").value.split("\n").map(s => sozuDuzelt(s.trim())).filter(Boolean);
    const enerji = document.querySelector(".enerji.secili")?.dataset.enerji || "normal";
    const sonuc = gunlukPlanla(satirlar, enerji, bugunNo(), simdiDk());
    el("checkinGorevler").value = "";
    checkinKaplama.classList.add("gizli");
    const parcalar = [];
    if (sonuc.dogrudan) parcalar.push(sonuc.dogrudan + " iş yazdığın saate");
    if (sonuc.yerlesen) parcalar.push(sonuc.yerlesen + " iş boş saatlerine");
    if (sonuc.listeye) parcalar.push(sonuc.listeye + " iş Boş vakitte listesine");
    if (parcalar.length) { bugundeyim(); bolumAc("bugun"); } else ciz();
    bildirimGoster(parcalar.length ? parcalar.join(", ") + " kondu." : "Bugün için bir şey yazmadın, iyi dinlenmeler.");
};

// ---------- Hazır program ----------
const sihirbazKaplama = el("sihirbazKaplama");
GUN_KISA.forEach((ad, i) => {
    const cip = dugmeYap("gun-cip" + (i === 5 ? " secili" : ""), ad, () => cip.setAttribute("aria-pressed", String(cip.classList.toggle("secili"))), GUN_ADLARI[i]);
    cip.setAttribute("aria-pressed", String(i === 5));
    cip.dataset.gun = i;
    el("sSporGunleri").append(cip);
});
el("sihirbazBtn").onclick = () => sihirbazKaplama.classList.remove("gizli");
el("sIptal").onclick = () => sihirbazKaplama.classList.add("gizli");
sihirbazKaplama.onclick = (e) => { if (e.target === sihirbazKaplama) sihirbazKaplama.classList.add("gizli"); };

// Dolu programın üstüne ikinci program binmesin: önce sorulur.
function programKur(ad, kur) {
    tazele();
    if (veri.tekrarlayan.length > 0 &&
        !confirm("Her hafta tekrar eden programın silinip yerine " + ad + " kurulsun mu?")) return false;
    tekrarlayanTemizle();
    kur();
    sihirbazKaplama.classList.add("gizli");
    bugundeyim();
    bolumAc(genisMi() ? "hafta" : "bugun");
    bildirimGoster("Programın kuruldu. Değiştirmek için bir işe dokun.");
    return true;
}
for (const dugme of document.querySelectorAll(".sablon")) {
    dugme.onclick = () => programKur(dugme.textContent.toLocaleLowerCase("tr"), () => sablonYukle(dugme.dataset.tur));
}
el("sOkulVar").onchange = (e) => { el("sOkulSaatleri").hidden = !e.target.checked; };
el("sOlustur").onclick = () => programKur("yenisi", () => sihirbazPlanUret({
    uyan: el("sUyan").value,
    yat: el("sYat").value,
    okulVar: el("sOkulVar").checked,
    okulBas: el("sOkulBas").value,
    okulBit: el("sOkulBit").value,
    zayifDersler: el("sDersler").value.split(",").map(s => s.trim()).filter(Boolean),
    gunlukCalisma: Number(el("sCalisma").value),
    sporGunleri: [...document.querySelectorAll("#sSporGunleri .gun-cip.secili")].map(c => Number(c.dataset.gun))
}));
// Boş takvimde soru yok: hemen kurulur, beğenilmezse "Geri al" ile kalkar.
function ornekSor() {
    const bostu = !veri.tekrarlayan.length;
    if (programKur("örnek lise programı", ornekProgramYukle) && bostu)
        bildirimGoster("Örnek lise programı kuruldu. Bir işe dokunup değiştir.", "Geri al", () => { tekrarlayanTemizle(); ciz(); });
}

// ---------- Odak sayacı ----------
// Odak + mola döngüsü. Biten tur güne "odak dakikası" yazar, bu da seriyi besler.
const odakKaplama = el("odakKaplama");
let odak = null; // {faz, kalan, bitis, calisiyor, sayac, tur, dagilma}
function odakAc(isAdi) {
    const odakSn = (veri.ayarlar.odakDk || 25) * 60, molaSn = (veri.ayarlar.molaDk || 5) * 60;
    odak = { faz: "odak", kalan: odakSn, odakSn, molaSn, calisiyor: false, sayac: null, tur: 1, dagilma: 0 };
    el("odakBaslik").textContent = isAdi;
    odakGoster();
    odakKaplama.classList.remove("gizli");
}
function odakGoster() {
    el("odakSayac").textContent = String(Math.floor(odak.kalan / 60)).padStart(2, "0") + ":" + String(odak.kalan % 60).padStart(2, "0");
    el("odakFaz").textContent = odak.faz === "odak" ? "Odaklan, telefonu bırak" : "Mola: esne, su iç";
    el("odakTur").textContent = odak.tur + ". tur";
    el("odakBaslat").textContent = odak.calisiyor ? "Duraklat" : "Başlat";
    document.querySelector(".odak-pencere").classList.toggle("molada", odak.faz === "mola");
}
el("odakBaslat").onclick = () => {
    odak.calisiyor = !odak.calisiyor;
    clearInterval(odak.sayac);
    if (odak.calisiyor) odak.sayac = setInterval(() => {
        odak.kalan--;
        if (odak.kalan <= 0) {
            if (odak.faz === "odak") {
                const dk = Math.round(odak.odakSn / 60), skor = Math.max(0, 100 - odak.dagilma * 10);
                odakEkle(dk);           // tam tur tamamlandı
                odakSkorKaydet(skor);
                bipCal();
                bildirimGoster(dk + " dk odak tamam, skor " + skor + "/100. Şimdi " + Math.round(odak.molaSn / 60) + " dk mola.");
                odak.dagilma = 0;
                odak.faz = "mola"; odak.kalan = odak.molaSn;
            } else {
                odak.faz = "odak"; odak.kalan = odak.odakSn; odak.tur++;
                bildirimGoster("Mola bitti, " + odak.tur + ". tur başlıyor.");
            }
            ciz();
        }
        odakGoster();
    }, 1000);
    odakGoster();
};
el("odakBitir").onclick = () => {
    clearInterval(odak.sayac);
    const gecenDk = odak.faz === "odak" ? Math.floor((odak.odakSn - odak.kalan) / 60) : 0;
    if (gecenDk >= 1) {
        const skor = Math.max(0, 100 - odak.dagilma * 10);
        odakEkle(gecenDk);
        odakSkorKaydet(skor);
        bildirimGoster(gecenDk + " dk odak kaydedildi, skor " + skor + "/100.");
    }
    odak = null;
    odakKaplama.classList.add("gizli");
    ciz();
};
// Odak sırasında sekmeden çıkmak dikkat dağınıklığı sayılır.
document.addEventListener("visibilitychange", () => {
    if (document.hidden && odak && odak.calisiyor && odak.faz === "odak") odak.dagilma++;
});
function bipCal() {
    if (veri.ayarlar.ses === false) return;
    try {
        const ses = new (window.AudioContext || window.webkitAudioContext)();
        for (let i = 0; i < 3; i++) {
            const osc = ses.createOscillator(), kazanc = ses.createGain();
            osc.frequency.value = 880;
            kazanc.gain.setValueAtTime(0.15, ses.currentTime + i * 0.25);
            kazanc.gain.exponentialRampToValueAtTime(0.001, ses.currentTime + i * 0.25 + 0.2);
            osc.connect(kazanc).connect(ses.destination);
            osc.start(ses.currentTime + i * 0.25);
            osc.stop(ses.currentTime + i * 0.25 + 0.2);
        }
    } catch (e) { /* ses desteklenmiyorsa sessiz geç */ }
}

// ---------- Hatırlatma ----------
// Uygulama açıkken iş başlamadan 5 dk önce ve başlarken bildirim gösterir.
const bildirilenler = new Set();
function bildirimAcikMi() { return "Notification" in window && Notification.permission === "granted" && depoOku("bildirimKapali") !== "1"; }
function bildirimDugmesiGuncelle() {
    el("bildirimBtn").hidden = !("Notification" in window);
    el("bildirimBtn").setAttribute("aria-pressed", String(bildirimAcikMi()));
    el("bildirimBtn").title = "Uygulama açıkken iş başlamadan 5 dakika önce haber verir";
}
el("bildirimBtn").onclick = async () => {
    if (Notification.permission !== "granted") {
        if (await Notification.requestPermission() === "granted") {
            depoSil("bildirimKapali");
            bildirimGoster("Açıldı. Uygulama açıkken 5 dakika önce haber veririm.");
        } else bildirimGoster("Bildirim izni kapalı. Tarayıcı ayarından açabilirsin.");
    } else if (bildirimAcikMi()) depoYaz("bildirimKapali", "1");
    else { depoSil("bildirimKapali"); bildirimGoster("Açıldı. Uygulama açıkken 5 dakika önce haber veririm."); }
    bildirimDugmesiGuncelle();
};
setInterval(() => {
    if (!bildirimAcikMi()) return;
    const simdi = new Date(), dk = simdiDk();
    for (const b of gunBloklari(haftaAnahtari(simdi), bugunNo())) {
        if (!b.bas || b.tamam) continue;
        for (const [fark, ek] of [[5, " 5 dakika sonra başlıyor"], [0, " şimdi başlıyor"]]) {
            const kimlik = b.id + "-" + fark + "-" + simdi.toDateString();
            if (dakika(b.bas) - dk !== fark || bildirilenler.has(kimlik)) continue;
            bildirilenler.add(kimlik);
            hatirlat(b.metin, { body: b.bas + "–" + b.bit + ek, icon: "ikon-192.png" });
        }
    }
}, 30000);
// Android'de sayfa doğrudan bildirim açamaz (new Notification hata verir);
// orada servis işçisi üzerinden gösterilir.
function hatirlat(baslik, secenek) {
    try { new Notification(baslik, secenek); }
    catch (e) {
        if ("serviceWorker" in navigator) navigator.serviceWorker.ready.then(k => k.showNotification(baslik, secenek)).catch(() => {});
    }
}

// ================= DİĞER =================
// Bölümler yalnız "Diğer" açıkken ve yalnız açık sayfa çizilir: her tikte
// 105 günlük haritayı yeniden kurmak zayıf telefonu boşuna yoruyordu.
function sayfaAc(ad) {
    acikSayfa = ad;
    ciz();
    kaydir("diger", 1);
    el("govde").scrollTop = 0;
    if (sayfadaMi()) el("geriBtn").focus({ preventScroll: true });
}
function sayfaKapat() {
    const ad = acikSayfa;
    acikSayfa = null;
    ciz();
    kaydir("diger", -1);
    const m = document.querySelector('.menu[data-sayfa="' + ad + '"]');
    if (m) m.focus();
}
for (const m of document.querySelectorAll(".menu[data-sayfa]")) m.onclick = () => sayfaAc(m.dataset.sayfa);
el("geriBtn").onclick = sayfaKapat;

function digerCiz() {
    const kutu = el("diger");
    kutu.hidden = !digerAcik;
    el("takvimKutu").hidden = el("yan").hidden = digerAcik;
    document.body.classList.toggle("diger-acik", digerAcik);
    if (!digerAcik) return;
    const acik = acikSayfa || (ikiSutunSorgu.matches ? "hedef" : null);   // geniş ekranda sağ yan boş kalmasın
    kutu.classList.toggle("sayfada", !!acikSayfa);
    for (const s of document.querySelectorAll(".sayfa")) s.hidden = s.dataset.ad !== acik;
    for (const m of document.querySelectorAll(".menu[data-sayfa]")) {
        if (m.dataset.sayfa === acik) m.setAttribute("aria-current", "true"); else m.removeAttribute("aria-current");
    }
    ozetleriYaz();
    const cizenler = { hedef: hedeflerCiz, aliskanlik: aliskanlikCiz, soru: soruCiz, deneme: denemeCiz, konu: konuCiz,
        kaynak: kaynakCiz, gelisim: gelisimCiz, tur: turlerCiz, asistan: asistanCiz };
    if (cizenler[acik]) cizenler[acik]();
}

function ozetleriYaz() {
    const seri = seriHesapla(), sv = seviyeBilgi();
    el("basari").textContent = [seri > 0 ? seri + " günlük seri" : "", sv.xp > 0 ? "Seviye " + sv.seviye : ""].filter(Boolean).join(" · ");
    const yakin = enYakinHedef();
    el("hedefOzet").textContent = yakin ? (yakin.kalan === 0 ? "bugün" : yakin.kalan + " gün kaldı") : "";
    const bugunK = tarihAnahtari(new Date());
    el("aliskanlikOzet").textContent = veri.aliskanliklar.length ? "bugün " + (veri.aliskanlikIz[bugunK] || []).length + "/" + veri.aliskanliklar.length : "";
    const soru = gunSoruToplam(bugunK);
    el("soruOzet").textContent = soru > 0 ? "bugün " + soru : "";
    el("denemeOzet").textContent = veri.denemeler.length ? "son net " + netYaz(veri.denemeler[veri.denemeler.length - 1].net) : "";
    el("konuOzet").textContent = veri.konular.length ? veri.konular.filter(k => k.durum === 2).length + "/" + veri.konular.length + " bitti" : "";
    const k = kaynakOzeti();
    el("kaynakOzet").textContent = k.toplam ? k.biten + "/" + k.toplam + " bitti" : "";
    el("gelisimOzet").textContent = sv.xp > 0 ? sv.xp + " puan" : "";
    el("turOzet").textContent = gizliKategoriler.size ? gizliKategoriler.size + " gizli" : "";
}
function netYaz(n) { return String(n).replace(".", ","); }
function bosYazi(m) { return yap("p", "panel-bos", m); }
function cubuk(yuzde, renk) {
    const k = yap("div", "cubuk"), i = yap("i");
    i.style.width = Math.max(0, Math.min(100, yuzde)) + "%";
    if (renk) i.style.background = renk;
    k.append(i);
    return k;
}
// Yazı kutusunda Enter, yanındaki düğmeye basmaktır.
function enterBagla(kutular, dugme) {
    for (const k of kutular) el(k).addEventListener("keydown", (e) => { if (e.key === "Enter") el(dugme).click(); });
}
enterBagla(["soruDersGiris"], "soruDersEkleBtn");
enterBagla(["dAd", "dDogru", "dYanlis", "dBos"], "denemeEkleBtn");
enterBagla(["dHedefNet"], "hedefNetBtn");
enterBagla(["konuDersGiris", "konuAdGiris"], "konuEkleBtn");
enterBagla(["kaynakAd", "kaynakDers", "kaynakToplam"], "kaynakEkleBtn");
enterBagla(["aliskanlikGiris"], "aliskanlikEkleBtn");
enterBagla(["hedefAd"], "hedefEkleBtn");
enterBagla(["esnekGiris"], "esnekEkleBtn");
enterBagla(["sohbetGiris"], "sohbetGonder");

// ---------- Soru sayacı ----------
function soruCiz() {
    const kap = el("soruListe"), bugun = bugunSorular(), dersler = soruDersleri();
    kap.innerHTML = "";
    if (!dersler.length) { kap.append(bosYazi("Ders ekle, çözdükçe artı düğmelerine bas. Bugün kaç soru çözdüğün burada dursun.")); return; }
    if (haftaSoruToplam()) kap.append(bosYazi("Bu hafta " + haftaSoruToplam() + " soru çözdün."));
    for (const ders of dersler) {
        const hedef = veri.soruHedefleri[ders], cozulen = bugun[ders] || 0;
        const satir = yap("div", "kayit"), ust = yap("div", "kayit-ust");
        ust.append(yap("b", "", ders), yap("span", "sayi" + (hedef && cozulen >= hedef ? " tamamdir" : ""), cozulen + (hedef ? "/" + hedef : "")));
        const d = yap("div", "arti-eksi");
        d.append(dugmeYap("", "−1", () => { soruEkle(ders, -1); ciz(); }, ders + ", 1 azalt"));
        for (const adet of [1, 5, 10]) d.append(dugmeYap("", "+" + adet, () => { soruEkle(ders, adet); ciz(); }, ders + ", " + adet + " ekle"));
        ust.append(dugmeYap("yazi-dugme", "Hedef", () => {
            const cevap = prompt("\"" + ders + "\" için günlük soru hedefi kaç olsun? (0 yazarsan hedef kalkar)", hedef || "");
            if (cevap === null) return;
            // Okunamayan girdi hedefe DOKUNMAZ: "12,5" eskiden hedefi sessizce siliyordu.
            const t = cevap.trim(), sayi = t === "" ? 0 : sayiOku(t);
            if (sayi === null) alert("\"" + t + "\" bir sayı değil. Hedef değişmedi.");
            else { soruHedefAyarla(ders, sayi); ciz(); }
        }, ders + ", günlük hedefi " + (hedef ? "değiştir" : "koy")));
        satir.append(ust);
        if (hedef) satir.append(cubuk(cozulen / hedef * 100));
        satir.append(d);
        kap.append(satir);
    }
}
el("soruDersEkleBtn").onclick = () => {
    soruDersEkle(el("soruDersGiris").value);
    el("soruDersGiris").value = "";
    ciz();
};

// ---------- Denemeler ----------
function cizgiGrafik(degerler, G, Y, enCok, ek, yazili) {
    const kenar = 10, x = i => degerler.length === 1 ? G / 2 : kenar + i * (G - 2 * kenar) / (degerler.length - 1);
    const y = v => Y - kenar - Math.max(0, v) / enCok * (Y - (yazili ? 3 : 2) * kenar);
    return "<svg viewBox='0 0 " + G + " " + Y + "' class='grafik' role='img' aria-label='Gelişim çizgisi'>" + (ek ? ek(y, G) : "") +
        "<polyline points='" + degerler.map((d, i) => x(i) + "," + y(d.deger)).join(" ") + "'/>" +
        degerler.map((d, i) => "<circle cx='" + x(i) + "' cy='" + y(d.deger) + "' r='3'><title>" + esc(d.ad) + "</title></circle>" +
            (yazili ? "<text x='" + x(i) + "' y='" + (y(d.deger) - 7) + "' text-anchor='" + (degerler.length > 1 && i === 0 ? "start" : degerler.length > 1 && i === degerler.length - 1 ? "end" : "middle") + "'>" + netYaz(d.deger) + "</text>" : "")).join("") + "</svg>";
}
function denemeCiz() {
    const grafKap = el("denemeGrafikKap"), liste = el("denemeListe"), denemeler = veri.denemeler;
    grafKap.innerHTML = liste.innerHTML = "";
    if (!denemeler.length) liste.append(bosYazi("Doğru, yanlış ve boş sayını gir; neti ben hesaplayayım, gelişimini çizeyim."));
    else {
        const son = denemeler.slice(-8), hedef = veri.hedefNet;
        grafKap.innerHTML = cizgiGrafik(son.map(d => ({ deger: d.net, ad: d.ad + ": " + netYaz(d.net) + " net" })), 340, 130,
            Math.max(...son.map(d => d.net), hedef || 0, 10), (y, G) => hedef
                ? "<line x1='0' x2='" + G + "' y1='" + y(hedef) + "' y2='" + y(hedef) + "'/><text class='hedef-yazi' x='" + G / 2 + "' text-anchor='middle' y='" + (y(hedef) - 5) + "'>hedef " + netYaz(hedef) + "</text>" : "", true);
        for (const d of [...denemeler].reverse().slice(0, 5)) {
            const satir = yap("div", "kayit yatay"), ad = yap("span", "ad", d.ad), t = new Date(d.tarih + "T12:00:00");
            ad.append(yap("small", "", d.tur + ", " + (isNaN(t) ? d.tarih : tarihMetni(t))));
            satir.append(ad, yap("b", "", netYaz(d.net) + " net"), silDugmesi(d.ad, () => { if (confirm("\"" + d.ad + "\" silinsin mi?")) { denemeSil(d.id); ciz(); } }));
            liste.append(satir);
        }
    }
    if (veri.hedefNet) el("dHedefNet").placeholder = "Hedef net: " + netYaz(veri.hedefNet);
}
el("denemeEkleBtn").onclick = () => {
    if (el("dDogru").value === "") { alert("En azından doğru sayısını gir."); el("dDogru").focus(); return; }
    // Hata dönerse KAYDEDİLMEZ ve söylenir: bozuk girdi sessizce sıfır sayılmasın.
    const sonuc = denemeEkle(el("dAd").value, el("dTarih").value || tarihAnahtari(new Date()), el("dTur").value,
        el("dDogru").value, el("dYanlis").value, el("dBos").value);
    if (sonuc && sonuc.hata) { alert(sonuc.hata); return; }
    for (const id of ["dAd", "dDogru", "dYanlis", "dBos"]) el(id).value = "";
    // Uyarı kaydı engellemez ama kaçırılmamalı: kaybolan bildirim değil, alert.
    if (sonuc && sonuc.uyari) alert(sonuc.uyari);
    else bildirimGoster("Deneme kaydedildi, net hesaplandı.");
    ciz();
};
el("hedefNetBtn").onclick = () => {
    const deger = sayiOku(el("dHedefNet").value);
    if (deger === null || deger < 0) { alert("Hedef net anlaşılamadı. Örnek: 12,5"); return; }
    hedefNetAyarla(deger);
    el("dHedefNet").value = "";
    ciz();
};

// ---------- Konu takibi ----------
const KONU_DURUM = ["Görmedim", "Tekrar", "Bitti"];
function konuCiz() {
    const kap = el("konuListe"), gruplar = {};
    kap.innerHTML = "";
    for (const k of veri.konular) (gruplar[k.ders] = gruplar[k.ders] || []).push(k);
    for (const ders in gruplar) {
        const grup = gruplar[ders], baslik = yap("h3", "grup-baslik", ders);
        baslik.append(yap("small", "", "%" + Math.round(grup.filter(k => k.durum === 2).length / grup.length * 100)));
        kap.append(baslik);
        for (const k of grup) {
            const satir = yap("div", "kayit yatay konu durum-" + k.durum);
            satir.append(dugmeYap("konu-durum", KONU_DURUM[k.durum], () => { konuDurumIlerle(k.id); ciz(); }, k.ad + ": " + KONU_DURUM[k.durum] + ". Değiştir"),
                yap("span", "ad", k.ad), silDugmesi(k.ad, () => { if (confirm("\"" + k.ad + "\" silinsin mi?")) { konuSil(k.id); ciz(); } }));
            kap.append(satir);
        }
    }
}
el("konuEkleBtn").onclick = () => {
    konuEkle(el("konuDersGiris").value, el("konuAdGiris").value);
    el("konuAdGiris").value = "";
    ciz();
};

// ---------- Gelişim ----------
function gelisimCiz() {
    const sv = seviyeBilgi(), xp = el("xpKutu");
    xp.innerHTML = "";
    const ust = yap("div", "kayit-ust");
    ust.append(yap("b", "", "Seviye " + sv.seviye), yap("span", "sayi", sv.xp + "/" + sv.sonrakiXp + " puan"));
    xp.append(ust, cubuk(Math.round(sv.ilerleme * 100)), bosYazi("Biten iş 10, odak dakikası 2, soru 1, alışkanlık 5 puan."));

    const gunler = isiHaritasiVerisi(105), enCok = Math.max(...gunler.map(g => g.puan), 1);
    el("isiHaritasi").innerHTML = "<h3 class='grup-baslik'>Son 15 hafta</h3><div class='isi' role='img' aria-label='Son 15 haftada " + gunler.filter(g => g.puan > 0).length + " gün çalıştın'>" +
        gunler.map(g => "<i class='s" + (g.puan === 0 ? 0 : Math.min(4, Math.ceil(g.puan / enCok * 4))) + "' title='" + g.tarih + ": " + g.puan + " puan'></i>").join("") +
        "</div><p class='panel-bos'>Kare ne kadar renkliyse o gün o kadar çalışmışsın.</p>";

    const icgorular = icgoruUret(), trend = haftaTrendi(8), ic = el("icgoruKutu");
    ic.innerHTML = (icgorular.length ? "<h3 class='grup-baslik'>Dikkat çekenler</h3><ul>" + icgorular.map(i => "<li>" + esc(sade(i)) + "</li>").join("") + "</ul>" : "") +
        (trend.some(t => t.puan > 0) ? "<h3 class='grup-baslik'>Son 8 haftanın puanı</h3>" +
            cizgiGrafik(trend.map(t => ({ deger: t.puan, ad: t.hafta + ": " + t.puan + " puan" })), 340, 80, Math.max(...trend.map(t => t.puan), 1)) : "");

    const rekor = haftalikRekorlar(), kap = el("rekorListe");
    kap.innerHTML = "";
    if (rekor.liste.length && rekor.liste[0].puan > 0) {
        const baslik = yap("h3", "grup-baslik", "En iyi haftaların");
        if (rekor.sira) baslik.append(yap("small", "", "bu hafta " + rekor.sira + ". sırada"));
        kap.append(baslik);
        rekor.liste.forEach((h, i) => {
            const satir = yap("div", "kayit yatay"), p = h.hafta.split("-W");
            satir.append(yap("span", "ad", (i + 1) + ". " + p[0] + ", " + Number(p[1]) + ". hafta" + (h.hafta === rekor.buHafta ? " (bu hafta)" : "")), yap("b", "", h.puan + " puan"));
            kap.append(satir);
        });
    }
}

// ---------- Görünen türler ----------
function turlerCiz() {
    const kap = el("filtreListe");
    if (!kap.children.length) for (const k in KATEGORILER) {
        const b = dugmeYap("menu anahtar", "", () => {
            if (gizliKategoriler.has(k)) gizliKategoriler.delete(k); else gizliKategoriler.add(k);
            ciz();
        });
        b.dataset.tur = k;
        b.innerHTML = "<span class='is-im' style='--renk:" + KATEGORILER[k].renk + "'>" + kategoriSimge(k) + "</span><span>" + KATEGORILER[k].ad + "</span><i class='salter' aria-hidden='true'></i>";
        kap.append(b);
    }
    for (const b of kap.children) b.setAttribute("aria-pressed", String(!gizliKategoriler.has(b.dataset.tur)));
}

// ---------- Haftanın dağılımı ----------
function istatistikCiz() {
    const anahtar = bakilanAnahtar(), dagilim = kategoriDagilimi(anahtar), kap = el("istatistikKutu");
    kap.innerHTML = "";
    const toplamDak = Object.values(dagilim).reduce((a, b) => a + b, 0);
    el("haftaPanel").hidden = !toplamDak;
    if (!toplamDak) return;
    const enCok = Math.max(...Object.values(dagilim));
    for (const [k, dk] of Object.entries(dagilim).sort((a, b) => b[1] - a[1])) {
        const satir = yap("div", "ist-satir");
        satir.append(yap("span", "", kategoriOf(k).ad), cubuk(Math.round(dk / enCok * 100), kategoriOf(k).renk), yap("span", "ist-deger", sureMetni(dk)));
        kap.append(satir);
    }
    const onceki = bakilanTarih();
    onceki.setDate(onceki.getDate() - 7);
    const fark = toplamDak - haftaOzeti(haftaAnahtari(onceki)).dakikaToplam;
    kap.append(bosYazi(fark === 0 ? "Önceki haftayla aynı." : "Önceki haftadan " + sureMetni(Math.abs(fark)) + (fark > 0 ? " fazla." : " az.")));
}

// ---------- Hedefler ----------
function hedeflerCiz() {
    const kap = el("hedefListe");
    kap.innerHTML = "";
    if (!veri.hedefler.length) kap.append(bosYazi("Sınav ya da teslim tarihi ekle, kaç gün kaldığını burada gör."));
    for (const h of veri.hedefler) {
        const kalan = hedefKalanGun(h.tarih), t = new Date(h.tarih + "T00:00:00"), satir = yap("div", "hedef");
        const ad = yap("span", "ad", h.ad);
        ad.append(yap("small", "", tarihMetni(t) + " " + GUN_ADLARI[(t.getDay() + 6) % 7]));
        satir.append(yap("span", "hedef-rozet " + (kalan < 0 ? "gecti" : kalan <= 3 ? "acil" : kalan <= 7 ? "yakin" : "uzak"),
            kalan < 0 ? "geçti" : kalan === 0 ? "bugün" : kalan + " gün"), ad, silDugmesi(h.ad, () => { if (confirm("\"" + h.ad + "\" silinsin mi?")) { hedefSil(h.id); ciz(); } }));
        kap.append(satir);
    }
}
el("hedefEkleBtn").onclick = () => {
    const ad = el("hedefAd"), tarih = el("hedefTarih");
    if (!ad.value.trim() || !tarih.value) { alert("Hedefin adını ve tarihini yaz."); (ad.value.trim() ? tarih : ad).focus(); return; }
    hedefEkle(ad.value, tarih.value);
    ad.value = tarih.value = "";
    ciz();
};

// ---------- Boş vakitte (saati belli olmayan işler) ----------
function esnekCiz() {
    const anahtar = bakilanAnahtar(), kap = el("esnekListe");
    const liste = gunBloklari(anahtar, -1);
    kap.innerHTML = "";
    // Telefonda boş liste yer kaplamasın: saatsiz yazılan iş onu kendiliğinden açar.
    el("esnekPanel").hidden = !liste.length && !genisMi();
    if (!liste.length) kap.append(bosYazi("Saati belli olmayan işler burada bekler."));
    for (const b of liste) {
        const satir = yap("div", "esnek" + (b.tamam ? " tamam" : ""));
        satir.dataset.id = b.id;
        satir.append(tikYap(anahtar, b), yap("span", "ad", b.metin), silDugmesi(b.metin, () => {
            if (b.tekrarli && !confirm("Bu iş her hafta tekrar ediyor. Tamamen silinsin mi?")) return;
            blokSil(anahtar, b.id);
            ciz();
            bildirimGoster("Silindi: " + b.metin);
        }));
        kap.append(satir);
    }
}
el("esnekEkleBtn").onclick = () => {
    blokEkle(bakilanAnahtar(), { gun: -1, metin: el("esnekGiris").value, kategori: "genel" }, false);
    el("esnekGiris").value = "";
    ciz();
};

// ---------- Alışkanlıklar ----------
function aliskanlikCiz() {
    const kap = el("aliskanlikListe"), bugunK = tarihAnahtari(new Date()), pzt = haftaBaslangici(new Date());
    kap.innerHTML = "";
    if (!veri.aliskanliklar.length) { kap.append(bosYazi("Her gün yaptığın küçük şeyleri ekle: su iç, erken kalk, kitap oku.")); return; }
    for (const a of veri.aliskanliklar) {
        const satir = yap("div", "esnek"), tik = yap("label", "tik"), k = yap("input"), c = yap("span");
        k.type = "checkbox";
        k.checked = aliskanlikYapildiMi(a.id, bugunK);
        k.setAttribute("aria-label", a.ad + ", bugün yapıldı");
        k.onchange = () => { aliskanlikIsaretle(a.id); ciz(); };
        c.innerHTML = simge("tik");
        tik.append(k, c);
        const seri = aliskanlikSerisi(a.id), ad = yap("span", "ad", a.ad), noktalar = yap("span", "noktalar");
        if (seri > 1) ad.append(yap("small", "", seri + " gün üst üste"));
        let kac = 0;
        for (let g = 0; g < 7; g++) {
            const t = new Date(pzt);
            t.setDate(t.getDate() + g);
            const dolu = aliskanlikYapildiMi(a.id, tarihAnahtari(t));
            if (dolu) kac++;
            const n = yap("i", dolu ? "dolu" : "");
            n.title = GUN_KISA[g];
            noktalar.append(n);
        }
        noktalar.setAttribute("role", "img");
        noktalar.setAttribute("aria-label", "bu hafta " + kac + " gün");
        satir.append(tik, ad, noktalar, silDugmesi(a.ad, () => { if (confirm("\"" + a.ad + "\" alışkanlığı silinsin mi?")) { aliskanlikSil(a.id); ciz(); } }));
        kap.append(satir);
    }
}
el("aliskanlikEkleBtn").onclick = () => {
    aliskanlikEkle(el("aliskanlikGiris").value);
    el("aliskanlikGiris").value = "";
    ciz();
};

// ---------- Kaynaklar ----------
function kaynakCiz() {
    const kap = el("kaynakListe");
    kap.innerHTML = "";
    if (!veri.kaynaklar.length) { kap.append(bosYazi("Kitaplarını ve soru bankalarını ekle, çözdükçe yüzdesini gör.")); return; }
    for (const k of veri.kaynaklar) {
        const yuzde = Math.round(k.yapilan / k.toplam * 100), satir = yap("div", "kayit"), ust = yap("div", "kayit-ust"), ad = yap("b", "", k.ad);
        if (k.ders) ad.append(yap("small", "", k.ders));
        ust.append(ad, yap("span", "sayi" + (k.yapilan >= k.toplam ? " tamamdir" : ""), k.yapilan + "/" + k.toplam + " · %" + yuzde));
        const d = yap("div", "arti-eksi");
        d.append(dugmeYap("", "−5", () => { kaynakIlerle(k.id, -5); ciz(); }, k.ad + ", 5 azalt"));
        for (const adet of [5, 10, 20]) d.append(dugmeYap("", "+" + adet, () => {
            if (kaynakIlerle(k.id, adet)) bildirimGoster("\"" + k.ad + "\" bitti, tebrikler!");
            ciz();
        }, k.ad + ", " + adet + " ekle"));
        d.append(silDugmesi(k.ad, () => { if (confirm("\"" + k.ad + "\" listeden silinsin mi?")) { kaynakSil(k.id); ciz(); } }));
        satir.append(ust, cubuk(yuzde), d);
        kap.append(satir);
    }
}
el("kaynakEkleBtn").onclick = () => {
    if (!kaynakEkle(el("kaynakAd").value, el("kaynakDers").value, el("kaynakToplam").value)) {
        alert("Kaynağın adını ve toplam soru ya da sayfa sayısını yaz.");
        return;
    }
    for (const id of ["kaynakAd", "kaynakDers", "kaynakToplam"]) el(id).value = "";
    bildirimGoster("Kaynak eklendi.");
    ciz();
};

// ---------- Asistan ----------
const gizlenenOneriler = new Set(); // bu açılışta "Geç" denilen öneriler
function asistanCiz() {
    const anahtar = bakilanAnahtar(), kap = el("asistanListe");
    kap.innerHTML = "";
    if (haftaKaydirma === 0) kap.append(yap("p", "brifing", sade(gunlukBrifing(anahtar, bugunNo(), simdiDk()))));
    const oneriler = oneriUret(anahtar, haftaKaydirma === 0 ? bugunNo() : 0).filter(o => !gizlenenOneriler.has(o.id));
    for (const o of oneriler) {
        const kart = yap("div", "kayit"), d = yap("div", "arti-eksi");
        d.append(dugmeYap("birincil", "Uygula", () => {
            for (const b of o.bloklar) blokEkle(anahtar, b, o.herHafta);
            for (const id of (o.silinecekler || [])) blokSil(anahtar, id); // listeden takvime taşınanlar
            gizlenenOneriler.add(o.id);
            bildirimGoster(o.bloklar.length + " iş eklendi.");
            ciz();
        }), dugmeYap("ikincil", "Geç", () => { gizlenenOneriler.add(o.id); asistanCiz(); }));
        kart.append(yap("b", "", sade(o.baslik)), yap("p", "panel-bos", sade(o.aciklama)), d);
        kap.append(kart);
    }
    if (!oneriler.length) kap.append(bosYazi("Şu an önerim yok, programın iyi görünüyor."));
    kap.append(yap("p", "soz", sade(gununSozu())));
}
function sohbetMesajCiz(metin, kimden) {
    const kutu = el("sohbetKutu");
    kutu.append(yap("div", "sohbet-balon " + kimden, metin));
    kutu.scrollTop = kutu.scrollHeight;
}
el("sohbetGonder").onclick = () => {
    const giris = el("sohbetGiris"), mesaj = giris.value.trim();
    if (!mesaj) return;
    tazele();
    if (surumEski) { bildirimGoster(""); return; }   // "ekledim" demek yalan olurdu
    giris.value = "";
    sohbetMesajCiz(mesaj, "ben");
    sohbetMesajCiz(sade(sohbetCevabi(sozuDuzelt(mesaj))), "bot");
    ciz();
};

// ---------- Yedek ----------
function indir(adres, ad) {
    const a = yap("a");
    a.href = adres;
    a.download = ad;
    a.click();
}
el("yedekAlBtn").onclick = () => {
    indir("data:application/json;charset=utf-8," + encodeURIComponent(disaAktar()), "planlayici-yedek-" + tarihAnahtari(new Date()) + ".json");
    bildirimGoster("Yedek dosyası indirildi.");
};
el("icsBtn").onclick = () => {
    indir("data:text/calendar;charset=utf-8," + encodeURIComponent(icsUret()), "haftalik-plan.ics");
    bildirimGoster("İndirilen dosyayı takviminde aç.");
};
el("yedekYukleGiris").onchange = (e) => {
    const dosya = e.target.files[0];
    if (!dosya) return;
    if (!yazilabilirMi() || !confirm("Yedek yüklenince ŞU ANKİ BÜTÜN VERİ yedektekiyle değişir. Devam edilsin mi?")) { e.target.value = ""; return; }
    const okuyucu = new FileReader();
    okuyucu.onload = () => {
        if (iceAktar(okuyucu.result)) { ciz(); alert("Yedek yüklendi."); }
        else alert("Bu dosya geçerli bir yedek değil. Planın olduğu gibi duruyor.");
        e.target.value = "";
    };
    okuyucu.readAsText(dosya);
};

// ---------- Haftalık karne (paylaşılabilir resim) ----------
el("karneBtn").onclick = () => {
    const o = haftaOzeti(bakilanAnahtar()), sv = seviyeBilgi(), tuval = yap("canvas");
    tuval.width = 600; tuval.height = 400;
    const c = tuval.getContext("2d");
    const yaz = (m, x, y, renk, font) => { c.fillStyle = renk; c.font = font + " Segoe UI, system-ui, sans-serif"; c.fillText(m, x, y); };
    c.fillStyle = "#1c1930"; c.fillRect(0, 0, 600, 400);
    c.fillStyle = "#a5a1ff"; c.fillRect(0, 0, 600, 8);
    yaz("Haftalık karnem", 40, 62, "#ffffff", "bold 28px");
    yaz(haftaAraligi() + " " + gunTarihi(6).getFullYear(), 40, 90, "#a7a2c6", "16px");
    [["Biten iş", o.biten + " / " + o.toplam], ["Planlanan", sureMetni(o.dakikaToplam)], ["Çözülen soru", String(haftaSoruToplam())],
     ["Seri", seriHesapla() + " gün"], ["Seviye", sv.seviye + " (" + sv.xp + " puan)"]].forEach(([ad, deger], i) => {
        yaz(ad, 40, 145 + i * 44, "#a7a2c6", "17px");
        yaz(deger, 260, 145 + i * 44, "#ffffff", "bold 19px");
    });
    yaz("meteotr06.github.io/planlayici", 40, 372, "#a5a1ff", "14px");
    indir(tuval.toDataURL("image/png"), "haftalik-karne.png");
    bildirimGoster("Karnen indirildi.");
};

// ---------- Ayarlar ----------
const ayarlarKaplama = el("ayarlarKaplama");
let ayarAcilis = {};   // pencere açıldığı andaki ayarlar
let gorunusAcilis = {};
el("ayarlarBtn").onclick = () => {
    tazele();
    ayarAcilis = Object.assign({}, veri.ayarlar);
    gorunusAcilis = { tema: depoOku("tema"), renk: depoOku("renk") };
    el("aOdakDk").value = veri.ayarlar.odakDk;
    el("aMolaDk").value = veri.ayarlar.molaDk;
    el("aVarsayilanSure").value = veri.ayarlar.varsayilanSure;
    el("aSes").checked = veri.ayarlar.ses !== false;
    ayarlarKaplama.classList.remove("gizli");
};
// Görünüm ve renk seçilince hemen denenir; Vazgeç eskisine döndürür.
function ayarVazgec() {
    for (const ad of ["tema", "renk"]) {
        if (depoOku(ad) === gorunusAcilis[ad]) continue;
        if (gorunusAcilis[ad] === null || gorunusAcilis[ad] === undefined) depoSil(ad); else depoYaz(ad, gorunusAcilis[ad]);
    }
    temaUygula();
    renkUygula();
    ayarlarKaplama.classList.add("gizli");
}
el("aKapat").onclick = ayarVazgec;
ayarlarKaplama.onclick = (e) => { if (e.target === ayarlarKaplama) ayarVazgec(); };
el("aKaydet").onclick = () => {
    const yeni = {
        odakDk: Math.max(5, Math.min(120, sayiOku(el("aOdakDk").value) || 25)),
        molaDk: Math.max(1, Math.min(60, sayiOku(el("aMolaDk").value) || 5)),
        varsayilanSure: Number(el("aVarsayilanSure").value) || 60,
        ses: el("aSes").checked
    };
    // Yalnız BURADA değiştirilen ayar yazılır: başka sekmede değişen ayar geri alınmasın.
    for (const ad in yeni) if (yeni[ad] !== ayarAcilis[ad]) ayarGuncelle(ad, yeni[ad]);
    ayarlarKaplama.classList.add("gizli");
    bildirimGoster("Ayarlar kaydedildi.");
    ciz();
};
el("aVeriSil").onclick = () => {
    if (!confirm("Program, denemeler, alışkanlıklar, puanlar: BÜTÜN verilerin silinecek. Emin misin?")) return;
    if (!confirm("Son kez soruyorum, geri dönüşü YOK. Önce yedek almak istersen Vazgeç'e bas. Yine de silinsin mi?")) return;
    tumVeriyiSil();
    location.reload();
};

// ---------- Görünüm (açık / koyu) ve renk ----------
const RENKLER = ["", "okyanus", "orman", "gunbatimi", "lavanta", "gri"];
function renkUygula() {
    const r = depoOku("renk"), gecerli = RENKLER.includes(r) ? r : "";
    if (gecerli) document.documentElement.dataset.renk = gecerli;
    else delete document.documentElement.dataset.renk;
    el("aRenk").value = gecerli;
}
// Kullanıcının seçimi kutsal; seçim yoksa cihaz dinlenir, cihaz susuyorsa AÇIK.
// Varsayılan diske yazılmaz.
const koyuSorgu = window.matchMedia("(prefers-color-scheme: dark)");
function temaKipi() {
    const k = depoOku("tema");
    return ["cihaz", "acik", "koyu"].includes(k) ? k : "cihaz";
}
function temaUygula() {
    const kip = temaKipi(), acik = kip === "acik" || (kip === "cihaz" && !koyuSorgu.matches);
    document.body.classList.toggle("acik", acik);
    el("temaBtn").setAttribute("aria-pressed", String(!acik));
    document.querySelector('meta[name="theme-color"]').content = acik ? "#f5f4fd" : "#131120";   // telefonun üst çubuğu
    el("aTemaKip").value = kip;
}
koyuSorgu.addEventListener("change", () => { if (temaKipi() === "cihaz") temaUygula(); });
el("aTemaKip").onchange = () => { depoYaz("tema", el("aTemaKip").value); temaUygula(); };
el("aRenk").onchange = () => { depoYaz("renk", el("aRenk").value); renkUygula(); };
el("temaBtn").onclick = () => {
    // GÖRÜNEN hâlden çevrilir, kayıttan değil: seçim yokken ilk dokunuş boşa gitmesin.
    depoYaz("tema", document.body.classList.contains("acik") ? "koyu" : "acik");
    temaUygula();
};

// ---------- Klavye kısayolları ----------
document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const aktif = document.activeElement;
    if (aktif && ["INPUT", "TEXTAREA", "SELECT"].includes(aktif.tagName)) return;
    if (document.querySelector(".kaplama:not(.gizli)")) return;
    const tus = e.key.toLowerCase();
    if (tus === "n") { e.preventDefault(); el("yeniBlokBtn").click(); }
    else if (tus === "t") { bugundeyim(); ciz(); }
    else if (tus === "g") bolumAc(gorunum === "bugun" ? "hafta" : "bugun");
    else if (tus === "a") el("ayarlarBtn").click();
    else if (e.key === "ArrowLeft" && !digerAcik) ilerle(-1);
    else if (e.key === "ArrowRight" && !digerAcik) ilerle(1);
    else if (e.key === "?") bildirimGoster("N: yeni iş · T: bugün · Sağ/sol ok: ileri/geri · G: gün/hafta · A: ayarlar");
});

// ---------- Ana çizim ----------
function ciz() {
    cizimBorcu = false;
    cizilenGun = new Date().toDateString();
    document.body.classList.toggle("gorunum-gun", gorunum === "bugun");
    if (digerAcik || gorunum === "bugun" || !genisMi()) ilkCizelge = true;   // çizelgeye her dönüşte gündüz saatleri üstte
    digerCiz();
    basligiCiz();
    const s = simdiCiz();
    if (!digerAcik) {
        if (gorunum === "bugun") gunCiz(el("takvimIc"), s);
        else if (genisMi()) cizelgeCiz(el("takvimIc"));
        else haftaListesiCiz(el("takvimIc"));
        esnekCiz();
        istatistikCiz();
    }
    onizle();
    geriEsitle();
}
genisSorgu.addEventListener("change", ciz);
ikiSutunSorgu.addEventListener("change", ciz);

// ---------- İki sekme: başka sekmede değişen plan burada da görünsün ----------
// Veriyi birleştiren cekirdek.js (tazele / kaydet), burası EKRANI günceller.
// Çizim bir adım ertelenir: tazele() bir düğmenin işlevi içinden de çağrılıyor.
let cizimBorcu = false;
function cizimBorcunuOde() {
    if (!cizimBorcu || surukleme) return;   // sürüklenen iş yok edilmez, bırakınca çizilir
    const odaktaki = document.activeElement && document.activeElement.closest
        ? document.activeElement.closest(".blok, .is") : null;
    ciz();
    if (odaktaki) blogaOdaklan(odaktaki.dataset.id);
}
tazelendi = () => { cizimBorcu = true; setTimeout(cizimBorcunuOde, 0); };
cakismaUyarisi = () => bildirimGoster(yazilamayanVar
    ? "Plan başka sekmede değişti ve bu sekmedekiler kaydedilemiyor. Diğer bölümünden yedek al."
    : "Plan başka sekmede değişmişti, ekran tazelendi. Son işlemini tekrarla.");
surumUyarisi = () => kaliciUyari("surumUyari",
    "Planlayıcının yeni sürümü başka sekmede açıldı. Bu sekme artık kaydetmiyor; planın güvende.",
    "Sayfayı yenile", () => location.reload());
eskiSekmeUyarisi = (adet, alinamayan) => kaliciUyari("eskiSekmeUyari",
    "Planlayıcının eski sürümü başka bir sekmede ya da kurulu uygulamada açık. " +
    (adet ? "Orada eklediğin " + adet + " iş buraya alındı. " : "") +
    (alinamayan > 0 ? alinamayan + " kayıt ALINAMADI (bozuk), o sekmeyi kapatmadan önce kontrol et. " : "") +
    (alinamayan < 0 ? "Oradaki kayıt okunamadı, hiçbir iş ALINAMADI. " : "") +
    "Orada yaptığın düzenleme, tik, silme, sayaç ve ayarlar alınmadı: o sekmeyi kapat ya da yenile.",
    "Tamam", (bar) => bar.remove());

window.addEventListener("storage", (e) => {
    // null: depo topluca temizlendi
    if (e.key === null || [KAYIT_ADI, ESKI_KAYIT_ADI, DAMGA_ADI].includes(e.key)) tazele();
});
// Dondurulan ya da geri tuşuyla dönülen sekmeye storage olayı gelmeyebilir.
document.addEventListener("visibilitychange", () => { if (!document.hidden) { tazele(); dakikaIsi(); } });
window.addEventListener("pageshow", () => tazele());
window.addEventListener("focus", () => tazele());

// Dakikada bir: "kaldı" yazısı ve şimdi çizgisi ilerler. Sıradaki iş değiştiyse
// ya da gün döndüyse ekran yenilenir. Sekme gizliyken hiçbir şey yapılmaz.
function dakikaIsi() {
    if (document.hidden) return;
    if (new Date().toDateString() !== cizilenGun) {
        bugundeyim();
        cizimBorcu = true;
        cizimBorcunuOde();
        return;
    }
    if (!el("simdi").hidden) {
        const s = siradakiIs();
        if (s.tur + (s.b ? s.b.id : "") !== simdiIzi) { cizimBorcu = true; cizimBorcunuOde(); return; }
        simdiYaz(s);
    }
    const cizgi = document.querySelector(".simdi-cizgi");
    if (cizgi) cizgi.style.top = (simdiDk() / 60 * SAAT_YUKSEKLIK) + "px";
}
setInterval(dakikaIsi, 20000);

// Başlangıç. Uyarı kancası yukle()'den ÖNCE takılır; depo daha önce
// (görünüm okunurken) bozulduysa bayrağa elle bakılır.
depoUyarisi = depolamaUyarisiGoster;
if (!depoCalisiyor) depolamaUyarisiGoster();
yukle();
bildirimDugmesiGuncelle();
temaUygula();
renkUygula();
arkaPlaniAyarla();
ciz();
