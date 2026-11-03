# ADR 0011 — Ses ve görüntü senkronu

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.9 ile ses izleri, işaretçiler ve el ile ağız senkronu geldi. Ağız senkronunda bir karelik
kayma bile fark edildiği için oynatmada ses ile görüntünün nasıl hizalandığı tanımlanmalı.

## Karar

1. **Ses dokümanda veridir, çalma uygulamadadır.** `AudioTrack` (core) yalnızca kaynak, başlangıç
   karesi, ses düzeyi ve sessizlik bilgisidir. Çözme, dalga formu ve çalma Web Audio ile
   `app/src/audio`'dadır; core DOM'suz kalır.
2. **Ses varken saat sesin saatidir.** Tüm izler aynı ana (`AudioContext.currentTime` + 50 ms
   pay) zamanlanır. Ekranda gösterilen kare, o an _duyulan_ sesin karesidir:
   `kare = başlangıç + ⌊(currentTime − başlama − çıkış gecikmesi) × fps⌋`
   (`heardFrame`). Çıkış gecikmesi `outputLatency + baseLatency`. Ses yokken saat
   `performance.now()`'dur. Tarayıcı yavaşlarsa kare atlanır; ses hiçbir zaman beklemez.
3. **Kare adımında kısa ses.** Oynatma dışında kare değişince o karenin 2 karelik sesi çalınır;
   ağız senkronunda heceyi bulmak için.
4. **Ağız senkronu işaretçilerle.** İşaretçi etiketi, switch katmanındaki bir alt katmanın
   adıyla eşleşirse "Key from markers" o kareye o alt katmanın anahtarını koyar
   (`keySwitchFromMarkers`). Otomatik fonem tanıma yoktur.

5. **Otomatik ağız senkronu ses yüksekliğiyle.** Kare başına RMS düzeyi en yükseğe oranlanır;
   eşiğin (%12) altı ilk alt katman (kapalı ağız), üstü sırayla daha açık şekiller. Bir şekil en
   az 2 kare kalır. Gerçek fonem tanıma bir konuşma tanıma modeli (büyük bağımlılık, lisans,
   indirme boyutu) gerektirdiği için şimdilik yok.
6. **Dışa aktarmada ses karışımı.** Sesler `OfflineAudioContext` ile tek stereo ize (48 kHz)
   karıştırılır ve WebCodecs `AudioEncoder` ile kodlanır: MP4'te AAC (yoksa Opus), WebM'de Opus.
   Video zaman damgaları kare numarasından, ses zaman damgaları örnek sayısından gelir; ikisi de
   0'dan başladığı için dosyada senkrondur.
7. **Tarayıcı sesi başlatmadıysa** (kullanıcı etkileşimi yok) ses saati durur; o sürede görüntü
   kendi saatiyle ilerler, ses başlayınca ses saatine geçer. Oynatıcıda otomatik oynatma bu
   yüzden sessiz başlar.

## Ölçüm ve tolerans

- Tolerans: **±1 kare** (24 fps'te ±42 ms). Görüntünün sesin önüne geçmemesi için gösterilen
  kare her zaman duyulan sesin karesidir ya da bir öncekidir (aşağı yuvarlama).
- Saat hesabı `app/test/audioTiming.test.ts` ile birim testlidir (gecikme düşülmesi, ses
  başlamadan karenin ilerlememesi, başlangıç ve ortadan çalma zamanlaması).
- Geliştirme makinesinde (Chromium, Windows, dahili ses) ölçülen: `baseLatency` 10 ms,
  `outputLatency` 0 ms (tarayıcı bildirmedi). Oynatmada 1 saniyede 21 kare ilerledi:
  24 kareden farkı başlangıçtaki 50 ms pay ve 10 ms gecikme kadardır (≈ 1,5 kare), sonrası
  ses saatiyle birebir.
- Bilinen sınır: Bluetooth kulaklıkların gecikmesini tarayıcılar çoğu zaman eksik bildirir;
  o durumda görüntü sesin 100–200 ms önüne geçebilir. Gerekirse kullanıcı ayarlı bir ofset
  eklenecek.

## Sonuçlar

- Dışa aktarılan MP4/WebM'de ses var; GIF ve PNG dizisinde yok.
- Oynatıcıda ses ilk tıklamadan sonra başlar (tarayıcı kuralı).
