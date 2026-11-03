# ADR 0014 — Kemik kısıtları ve ters kinematik (IK)

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.11'in ikinci bölümü: açı sınırı, bir kemiğin başka bir kemiği izlemesi (takip), hedef
kemiğe uzanan IK zinciri (ayağı yerde tutmak) ve kemikleri elle IK ile sürüklemek. Kabul
ölçütü: IK çözümü kararlı olmalı (aşırı uzama, titreme yok).

## Karar

1. **Kısıtlar kemikte, canlandırılmaz** (`Bone.constraints`: `minAngle`, `maxAngle`,
   `follow { boneId, ratio }`, `target { boneId, chain, softness? }`). Kanallar kemiğin kendi
   değerlerini verir; kısıtlar her karede `poseBones` içinde son duruşu hesaplar. Sıra: açı
   takibi (izlenen kemiğin kendi açısının dinlenme açısından farkı × oran), açı sınırı, sonra
   dizideki sırayla IK hedefleri. Takip zincirlenmez (izlenen kemiğin kendi açısı kullanılır);
   böylece döngü olamaz.
2. **Kendi değer / son değer ayrımı.** `ResolvedBone.values` son değerler, `ownValues`
   kemiğin kendi değerleri. Manipulate Bones, Bones paneli ve "Add key" kendi değerleri yazar;
   kısıtın katkısı (son açı − kendi açı) yazılan değerden düşülür. Böylece takip eden kemiği
   döndürmek takibin payını anahtara iki kez yazmaz.
3. **IK çözücü: iki kemikte kesin çözüm, gerisi CCD.** İki kemikli zincir (kol, bacak)
   kosinüs yasasıyla tek adımda çözülür; bükülme yönü şimdiki (ileri kinematik) duruştan
   alınır, düzse saat yönü. Daha uzun zincirler ve açı sınırına takılan çözümler CCD ile
   (en fazla 64 tur) inceltilir. Her adım ucu hedefe yaklaştırır ya da yerinde bırakır; sonuç
   aynı girdiyle her zaman aynıdır (titreme yok). Ulaşılamayan hedefte zincir ona doğru düz
   uzanır, kemik boyları değişmez (aşırı uzama yok).
4. **Yumuşak IK isteğe bağlı** (`target.softness`, arayüzde "Soften full stretch"). Tam
   uzanmaya yakın açı, uzaklığın karekökü gibi hızlı değişir (diz "sıçraması"). Yumuşatma
   açıkken zincir boyunun son %6'sında uç hedefe üstel yaklaşır; açı değişimi sınırlı kalır
   ama zincir tam düzleşmez. Varsayılan kapalı: Moho gibi, dinlenme duruşunda düz olan ve
   hedefi ucunda duran bacak düz kalır.
5. **Hedef zincirin kendisi ya da üst ucunun alt kemiği olamaz** (`canTargetBone`): zincir
   döndükçe hedef de kaçar, çözüm kararsızlaşır. Dosyada geçersiz kısıt yok sayılır, komut
   ise reddeder. Hedef veya izlenen kemik silinince kısıt kalkar; iskelet kopyalanınca
   kimlikler yenilenir.
6. **Dinlenme duruşu kısıtsızdır.** Bağlamalar `kemik(kare) × kemik(dinlenme)⁻¹` ile
   çalıştığından dinlenme matrisi kayıtlı değerlerden hesaplanır; IK hedefi zincirin ucunda
   değilse 0. karede de zincir hedefe uzanır ve bağlı şekiller oynar (Moho'daki gibi hedef
   kemiği uca koymak gerekir).
7. **Elle IK:** Manipulate Bones'ta Ctrl+sürükleme, kemiğin ucunu imlece uzatır; kemik ve
   ebeveyni döner (2 kemik). Çözüm şimdiki duruştan başlar, her harekette küçük adımlarla
   ilerler; tüm değişiklikler tek undo adımıdır.
8. **Kemik katmanları arası referans iç içe kemik katmanlarıyla yapılır:** iç kemik
   katmanı dış iskeletin bir kemiğine katı bağlanır (`layerBindings`), içindeki çizimler
   kendi iskeletine (katı veya esnek) bağlanır; dönüşümler birbirine eklenir. Moho'daki
   gibi bir iskeletin başka yerdeki kopyasını izleyen "referans katmanı" bu sürümde yok.

## Sonuçlar

- Dosya formatı 5'e isteğe bağlı `constraints` eklendi (v0.11 aynı sürümde yayımlandığından
  ayrı geçiş gerekmez).
- Kısıtlı kemiğin panelde gösterilen değeri kendi değeridir; kısıt başka bir açı verdiğinde
  panel bunu ayrıca yazar.
- Açı sınırı yerel açıya (ebeveyne göre) uygulanır; 360°'yi aşan sınırlar olduğu gibi kalır.
