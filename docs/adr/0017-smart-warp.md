# ADR 0017 — Smart Warp (warp katmanı)

- Durum: Kabul edildi
- Tarih: 2026-11-04

## Bağlam

v0.14, kafa dönüşü gibi kemikle yapılması zor deformasyonlar için Moho'daki Smart Warp'ı
getiriyor: alt katmanları büken bir ızgara, ızgaranın smart bone / kadranla sürülmesi. Kabul
ölçütü: 3 pozlu (sol/orta/sağ) kafa dönüşü tek kadranla akıcı çalışmalı.

## Karar

1. **Warp katmanı ayrı bir kap katman türüdür** (`type: "warp"`): grup gibi alt katman taşır,
   ek olarak bir ızgara (`mesh`). Büküm warp katmanının altındaki her şeye uygulanır; ayrı bir
   "hangi katmanı etkiler" bağı yoktur (katmanı içine sürüklemek yeter).
2. **Düzgün dinlenme ızgarası.** Dinlenme duruşu bir dikdörtgen ve `cols × rows` hücredir;
   yalnızca köşelerin kayıtlı/canlandırılmış konumları saklanır. Noktanın hangi hücrede olduğu
   doğrudan hesaplanır (arama yok). Serbest biçimli ızgara (Moho'da çizilen ağ) şimdilik yok.
3. **Izgara noktaları nokta kanallarını kullanır.** Köşelerin kimlikleri şekil noktalarıyla
   aynı kimlik uzayındadır ve `animation.points` kanallarıyla canlandırılır. Bu sayede anahtar,
   geçiş, eğri editörü, kopyala/yapıştır ve özellikle **aksiyonlar** (ADR 0015) ek kod olmadan
   ızgarada da çalışır: kadranla sürülen büküm, aksiyonda ızgarayı oynatmaktır.
4. **Catmull-Rom bikübik ara değer.** Köşelerin dinlenmeden farkları (yer değiştirmeler)
   bikübik Catmull-Rom ile ara değerlenir. Hücre sınırlarında büküm ve eğimi süreklidir (çift
   doğrusal ara değer eğrileri sınırda kırardı); doğrusal bükümler (kaydırma, eğme, ölçek)
   aynen korunur. Izgara dışındaki komşu köşeler kenardan doğrusal uzatılır; ızgaranın dışındaki
   noktalar en yakın kenarın yer değiştirmesini alır, böylece çizim yırtılmaz. Catmull-Rom
   iki taşınan köşe arasında hafifçe taşabilir; bu kabul edildi.
5. **Büküm noktalara uygulanır ve yerel afin matris olarak saklanır.** Her nokta için kemik
   dönüşümü ve bükümün o noktadaki yerel afin yaklaşımı (noktayı tam bükülmüş konuma taşıyan,
   doğrusal kısmı türev olan matris) tek matriste birleşir ve `ResolvedVectorLayer.pointDeforms`
   içine yazılır. Kollar türevle döner; nokta sürükleme gibi mevcut araçlar görünen konumu
   kayda bu matrisin tersiyle çevirdiği için değişmeden çalışır. Sıra: canlandırma ve aksiyon
   farkı, kemikler, sonra içteki warp'tan dıştakine bükümler.
6. **Resimler 1. bölümde bükülmez.** Resim katmanını bükmek üçgenlere bölünmüş dokulu çizim
   gerektirir (renderer değişikliği); 2. bölüme bırakıldı.

## Sonuçlar

- Dosya formatı 8 (geçiş 7 → 8 yapıyı değiştirmez).
- Oynatıcı ve dışa aktarma `evaluate` kullandığından bükümü ek kod olmadan gösterir.
- Büküm yalnızca noktaları taşır: az noktalı şekiller ızgaranın iç noktalarından az etkilenir
  (Moho'da da böyle). Ayrıntılı çizimler doğal olarak iyi bükülür.
- Katmanın noktalarını listeleyen her yer (silme, kopyalama, kimlik denetimi, zaman çizelgesi)
  `layerPointIds` kullanır; ızgara noktaları böylece kendiliğinden dahil olur.
