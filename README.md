# kare

Tarayıcıda çalışan 2D vektör ve kemik animasyon programı. Geliştirme planı için
[yol haritasına](animasyon-programi-yol-haritasi.md) bakın.

## Çalıştırma

Gerekenler: Node.js 20 veya üstü ve pnpm (`npm install -g pnpm@9`).

```bash
pnpm install
pnpm dev
```

Ardından http://localhost:5173 adresini açın.

## Araçlar

| Araç            | Kısayol | Kullanım                                                             |
| --------------- | ------- | -------------------------------------------------------------------- |
| Seç             | V       | Tıkla, Shift ile ekle/çıkar, boş alanda sürükle: kutu seçim          |
| Nokta ekle      | A       | Art arda tıkla; ilk noktaya tıkla: kapat; çizgiye tıkla: araya ekle  |
| Eğri            | C       | Seçili noktanın kolunu sürükle; Alt: kolları ayır / noktadan kol çek |
| Taşı            | T       | Herhangi bir yerden sürükle: seçimi taşı                             |
| Boya kovası     | B       | İçe tıkla: dolgu; çizgiye tıkla: çizgi rengi; Alt+tıkla: renk al     |
| Katman dönüştür | L       | Sürükle: taşı; köşe: ölçekle; üst tutamaç: döndür; artı: pivot       |

Katmanlar sağ paneldedir: ekle (vektör, grup, resim), sürükle-bırak ile sırala veya gruba taşı,
çift tıklayarak yeniden adlandır.

Delete: seçili noktaları sil · Esc: seçimi kaldır / çizimi bitir · Ctrl+A: tümünü seç ·
Ok tuşları: 1 birim kaydır (Shift ile 10)

## Animasyon

Alttaki zaman çizelgesinde bir kareye gidin ve katmanı veya noktaları değiştirin; o karede
anahtar kendiliğinden oluşur. Enter: oynat/durdur · `,` / `.`: önceki/sonraki kare ·
Home / End: başa/sona. Anahtarlar sürüklenebilir; zaman çizelgesi odaktayken Delete siler,
Ctrl+C / Ctrl+V kopyalar/yapıştırır.

## Dosyalar ve dışa aktarma

- **Kaydet** (Ctrl+S) / **Farklı kaydet** (Ctrl+Shift+S) / **Aç** (Ctrl+O): `.kare` paketi
  veya `.json`. Çalışma ayrıca tarayıcıya otomatik kaydedilir.
- **Dışa aktar** (Ctrl+E): MP4, WebM, GIF, PNG dizisi.
- **Önizle**: animasyonu editörsüz oynatıcıda açar. Oynatıcı başka bir sayfaya gömülebilir:

```html
<iframe src="https://<adres>/player.html?src=animasyon.kare" width="640" height="400"></iframe>
```

## Tuval kısayolları

| Eylem    | Kısayol                               |
| -------- | ------------------------------------- |
| Kaydır   | Orta tuş veya Space + sol tuş sürükle |
| Yakınlaş | Fare tekerleği (imleç etrafında)      |
| Sığdır   | Shift+1                               |
| Geri al  | Ctrl+Z                                |
| Yinele   | Ctrl+Y veya Ctrl+Shift+Z              |
