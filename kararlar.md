# kararlar.md
### v8 (kale-savasi-v8.zip)
- Displacement Map: Zemin, patika ve kale taşlarında `displacementMap` + `displacementScale` (ESC > Ayarlar'dan ayarlanabilir).
- Blender GLB Desteği: `src/blender-loader.js` ile asker, golem ve sol/sağ kale için `.glb` yükleme ve animasyon klipsi çalma.
- Normal Map & PBR: `map`, `normalMap`, `roughnessMap` ve `displacementMap` katmanları.
- Shadow Map: `PCFSoftShadowMap` ve ESC menüsünden seçilebilir `1024 / 2048 / 4096` gölge çözünürlüğü.
- Skeletal Animation: GLB `AnimationMixer` desteği ve prosedürel askerlerde bacak/gövde/pelerin/kılıç eklem animasyonu.
- Particle System: `src/particle-system.js` ile `THREE.Points` tabanlı duman, kıvılcım, top patlaması ve toz partikülleri.
- Instancing: Ağaçlar ve kayalar için `InstancedMesh` (gölge cast/receive aktif).
- Color Grading: `EffectComposer` + özel `ShaderPass` (Sinematik, Canlı, Noir, Sıcak) ve pozlama kontrolü.

### v9 (kale-savasi-v9.zip)
- Kale yıkıldıktan sonra çıkan tur yenileme ekranı görseldeki yatay zafer bandına (`YEŞİL ORDU KAZANDI` / `Kırmızı kale yıkıldı` + sarı `YENİ TUR [ENTER]` butonu) dönüştürüldü.

### v10 (kale-savasi-v10.zip)
- Kalenin canı azaldıkça kulelerin, mazgalların, kapının ve ana gövdenin eşik sırasıyla kopup yerçekimi + sektirme + toz/kıvılcım partikülleriyle düşmesi eklendi.

### v11 (kale-savasi-v11.zip)
- ESC menü paneli görseldeki taş dokulu arka plan, koyu/parşömen logo kutusu, aktif sol şeritli renkli butonlar (`Tam ekran yap [F11]`) ve parşömen `Kontroller` listesi tasarımına birebir güncellendi.

### v12 (kale-savasi-v12.zip)
- Taraf seçmeden hediye atanların hediyeleri varsayılan olarak bloklandı (`requireTeamForGifts: true`).
- Hediyeler artık izleyicinin seçtiği tarafa (1=Yeşil, 2=Kırmızı) göre tetikleniyor.
- ESC > Hediyeler & Özel içine Hediye Tetikleme Paneli (eşleşme ekleme/silme, Asker Bas / Çarpan Kasası seçimi, kasa tetikleyen hediye adları) eklendi.

### v13 (kale-savasi-v13.zip)
- En çok asker tablosu ve üst Scoreboard büyütüldü, kontrast/okunabilirlik artırıldı.
- İki kale arasındaki toprak patika yol dokusu ve rengi belirginleştirildi.
- Oto kamera yeni çıkan askerlere ve yoğunluk merkezine odaklanacak, ara sıra yukarıdan ve yoğunluğun olduğu kaleye bakacak şekilde güncellendi.
- Hediye Tetikleme Panelindeki 'Ne Tetikler?' seçimine Dev Top, Ok Yağmuru, Dört Nala Atlı Birlik ve Dev Taş Adam eklendi.

### v14 (kale-savasi-v14.zip)
- Beğeni eşiği 200 yapıldı ve her 200 beğenide kullanıcının takımına 10 asker eklendi (çarpan destekli).
- Takip (`follow`) olayına kullanıcının takımına 25 asker ekleme eklendi (taraf seçimi zorunlu opsiyonu ile).
- Hediye Tetikleme Paneli içine Beğeni Eşiği, Beğeni Askeri, Takip Askeri ve Takip Taraf Zorunluluğu ayarları eklendi.

### v15 (kale-savasi-v15.zip)
- `bridge/tiktok-bridge.mjs` içine `http://localhost:8081/avatar?url=...` proxy ve 30 dakikalık bellek önbelleği eklendi (TikTok CDN CORS/hotlink engellerini aşmak için).
- `extractAvatarUrl` genişletildi (`avatarThumb`, `avatarMedium`, `avatarLarge`, `urlList` desteği).
- Kullanıcı adı değiştiğinde eski `roomId` yapışmasını engelleyen `subscribe` mantığı eklendi.

### v16 (kale-savasi-v16.zip)
- Her izleyicinin her turda yalnızca 1 kere `1`/`2` ile takıma girme hakkı eklendi (`roundJoinedUsers`).
- Tur içinde tekrar `1` veya `2` yazanların ek asker basması engellendi; mevcut tur takımı korunuyor ve spam uyarısı gösteriliyor.
- Yeni tur (`resetRound`) başladığında `roundJoinedUsers` sıfırlanıyor.

### v17 (kale-savasi-v17.zip)
- Çark durduğunda merkezdeki kartın `chosen.mult` ile birebir hizalanması sağlandı (3x görünüp 10x'e atlama hatası giderildi).
- Web Audio API ile çark dönme tik sesi ve kazandığında patlama + akor sesi eklendi.
- Çark patladığında hem kasa üzerinde kıvılcım/patlama efekti hem de ilgili kalenin üzerinde 3D patlama parçacıkları tetikleniyor.
- Aktif çarpan kontrolü (`getActiveMultiplier`) süresi dolduğunda temiz `1x` değerine sıfırlanıyor.

### v18 (kale-savasi-v18.zip)
- Beğeni eşiği 200'den 100'e düşürüldü (100 beğeni = 10 asker, varsayılan).
- Kale renkleri değiştiğinde zafer bandı rengi, kenarlığı, parlaması ve CSS değişkenleri (`--victory-color`, `--green-castle-color`, `--red-castle-color`) kazanan kalenin rengine göre dinamik güncelleniyor.

### v19 (kale-savasi-v19.zip)
- `bridge/tiktok-bridge.mjs` içine HTML/live üzerinden otomatik `roomId` çözümleyici (`resolveRoomIdFromHtml`) ve `TIKTOK_COOKIE` / `SIGN_API_KEY` desteği eklendi.
- Kullanıcı adı değişiminde eski `roomId` sıfırlanıyor; başarısız denemelerde yeniden bağlanma boş `roomId` ile tekrar deniyor.
- `bridge_status` olayları oyunun durum satırına (`Baglaniliyor`, `Bagli`, `Hata`, `Baglanti kesildi`) bağlandı; bağlantıyı kesince köprüye `disconnect` komutu gönderiliyor.

### v20 (kale-savasi-v20.zip)
- Kök dizine `baslat.bat` eklendi (`node_modules` yoksa otomatik `npm install`, TikTok Bridge ve yerel HTTP sunucusunu tek tıkla açar; `python` yoksa `npx serve` yedeğine geçer).

### v21 (kale-savasi-v21.zip)
- `like` olayındaki tanımsız `likeCounters` hatası `likeBuckets` ile düzeltildi (100 beğeni = 10 asker artık sahaya giriyor).
- Hediye ve beğeni kuyruğundaki sınırlar kaldırıldı/yükseltildi (`EventQueue` 100.000, `normalizeLiveEvent` 5.000).
- `1`/`2` mesaj spam koruması (tur başına 1 giriş hakkı) korundu; ZIP kök klasörü `kale-savasi-v21/` olarak düzenlendi.

### v22 (kale-savasi-v22.zip)
- Oto kamera öncelik sırası yeniden kuruldu:
  1. Yeni oyuncu girişi (`1`/`2`) veya özel yetenek (Dev Taş Adam, Atlı Birlik, Dev Top, Ok Yağmuru) tetiklendiğinde ilgili birimi **5 saniye** takip eder.
  2. 5 saniye dolunca (veya özel/giriş yokken) **canı azalan kaleye** kilitlenir (`notifyCastleDamaged`).
  3. Hiçbir kalenin canı azalmıyorsa **ortayı yandan** savaşı gösterecek geniş cephe açısına döner.

### v23 (kale-savasi-v23.zip)
- Manuel kamera kontrolünde 20 saniye boyunca hiç hareket (klavye, fare sürükleme veya tekerlek) olmazsa otomatik kameraya dönüş süresi 5 saniyeden **20 saniyeye** çıkarıldı (`manualOverrideUntil`, `touchManualCameraOverride`).

### v24 (kale-savasi-v24.zip)
- `R` tuşuna basıldığında oto kamera ve odak zamanlayıcıları (`manualOverrideUntil`, `camFocusUntil`, `damagedCastleUntil`) temizlenerek anında otomatik moda dönüş eklendi.
- Tüm manuel kamera tetikleyicilerinde 20 saniyelik hareketsizlik sonrası otomatik kameraya dönüş pakete tam işlendi.

### v25 (kale-savasi-v25.zip)
- Kale canı 1.000.000 (1M), tur girişi +5, 100 beğeni +15, takip +25 ve aktif çarpan 30sn olarak güncellendi.
- `Perfume` hediyesi izleyicinin ilk seçtiği takıma kasa açacak şekilde eklendi.
- `src/multiplier-crate.js` içine balta darbesi, kilit kırma, kapak açılma, çark animasyonu ve kuyruk (`pending`) sistemi eklendi.
- Okçu birliği görseli ve menzilli ok desteği `src/soldier-mesh.js` ile korundu.

### v26 (kale-savasi-v26.zip)
- Mobil/dikey TikTok Live ekranlarında skor tablosu, en çok asker sıralaması, sağ/sol bildirimler ve alt tuş bilgilendirme paneli büyütülüp okunaklı hale getirildi (`v26-live-hud-scale`, `applyLiveScale`).

### v27 (kale-savasi-v27.zip)
- Çarpan havuzu `1x–10x` ile sınırlandı (`MULTIPLIER_POOL`, `maxMultiplier: 10`, `getActiveMultiplier` clamp).
- Ekrana büyük ve okunaklı **1 VEYA KIRMIZI** / **2 VEYA YEŞİL** yönlendirme panelleri eklendi (`#v27-team-callouts`).
- Sohbet taraf seçiminde `1`/`kırmızı` ve `2`/`yeşil` eşleşmeleri desteklendi.

### v28 (kale-savasi-v28.zip)
- Bitiriş ekranındaki `ReferenceError: winnerTeam is not defined` hatası düzeltildi; kule yıkıldığında kazanan ordunun bitiriş banner'ı, konfeti ve yan bildirim (`Kule Yıkıldı!`) tekrar aktif hale getirildi (`z-index: 95`).
- Tur girişi (`1` / `2` / `kırmızı` / `yeşil`) artık `+5` asker (`roundJoinSoldiers: 5`, aktif çarpan varsa çarpanla çarpılır) spawn ediyor.

### v29 (kale-savasi-v29.zip)
- `event.count >= 5` yüzünden çoklu hediyelerde (ör. 3x/5x TikTok) otomatik kasa açılma bug'ı kaldırıldı.
- Varsayılan kasa listesi `['Perfume']` yapıldı ve eski `['Rose', 'Lion', 'TikTok']` `localStorage` kaydı otomatik temizlenir.

### v30 (kale-savasi-v30.zip)
- Kod içindeki sabit `perfume` / `parfüm` kasa kontrolleri ve `ui-overlay.js` içindeki eski `['Rose', 'Lion', 'TikTok']` fallback listesi tamamen kaldırıldı; kasa yalnızca **Hediyeler & Özel** panelindeki `Kasa Açan Hediye Adları` ve `Çarpan Kasası Aç` eşleşmesiyle açılır.
- **Hediyeler & Özel** paneline `Yorum ile Katılma (1 / 2) Gelen Asker` kutusu (`roundJoinSoldiers`) eklendi ve kalıcı kayıt (`saveConfig`/`loadSavedConfig`) bağlandı; takip, beğeni, yorum girişi ve hediyeler yalnızca panelden ayarlanan sayılarla çalışır.

### v31 (kale-savasi-v31.zip)
- Takip ödülünde tur başına 1 hak sınırı ve takip-bırak/geri-takip spam koruması eklendi (`roundFollowedUsers`). Aynı kullanıcı aynı tur içinde tekrar takip ederse asker spawn edilmez, durum satırı ve akışta spam uyarısı gösterilir; yeni turda (`resetRound`) haklar sıfırlanır.

### v32 (kale-savasi-v32.zip)
- Takip spam kontrolü hem `id` hem `name` anahtarlarıyla (`id:...` ve `name:...`) çift kilitlenecek şekilde güçlendirildi; aynı turda takipten çıkıp geri giren kullanıcılar 2. kez ödül alamaz.
- `bridge/tiktok-bridge.mjs` tarafına 2500ms tekrarlayan `follow` olay filtresi eklendi.

### v33 (kale-savasi-v33.zip)
- `Zeynep ★` gibi sembollü/Unicode isimler ve farklı `userId`/`uniqueId` eşleşmeleri için normalize takip kilidi (`id`, sembolsüz `name`, `raw` ve `avatarUrl`) eklendi.
- Tarayıcının eski `main.js` önbelleğini kullanmasını önlemek için `index.html` içine `./src/main.js?v=33` eklendi.

### v34 (kale-savasi-v34.zip)
- Ayarlardaki **Test et** panelinde Sol ve Sağ takım pelerinli asker butonları `+50` asker basacak şekilde güncellendi.
- Özel yetenek test butonları (Dev Top Atışı, Ok Yağmuru, Atlı Birlik, Dev Taş Adam) hem Sol hem Sağ takım için eklendi.

### v35 (kale-savasi-v35.zip)
- Aynı anda birden fazla izleyicinin beğeni atmasında takım/kova eşleşmelerinin düşmemesi için `normalizeUserKey`, `resolveTeamForUser` ve `bindTeamForUser` eklendi.
- Eşzamanlı beğeni patlamalarında kuyruk tıkanmasını ve kamera kilidinin tek kişide kalmasını önlemek için tek seferde kuyruğa eklenen beğeni askeri tavanlandı ve `index.html` önbellek etiketi `v=35` yapıldı.
