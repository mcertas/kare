# ADR 0008 — Eylemler, kısayollar ve kullanıcı tercihleri

- Durum: Kabul edildi
- Tarih: 2026-11-03

## Bağlam

v0.7 ile menü çubuğu Dosya'nın ötesine geçti; komut paleti, değiştirilebilir kısayollar ve
kısayolları listeleyen bir pencere eklendi. Kısayollar o güne kadar üç yerde sabit kodluydu:
`App.tsx` (dosya, undo, oynatma), editör (araç harfleri, Delete, Esc, Ctrl+A) ve `CanvasView`
(Shift+1). Menüdeki kısayol metinleri de elle yazılıyordu.

## Karar

1. **Tek eylem listesi.** Kullanıcının çalıştırabildiği her şey bir `AppAction`'dır
   (`app/src/actions`): kimlik, etiket, kategori, varsayılan kısayollar, `run`, isteğe bağlı
   `enabled`. Menüler (`buildMenus`), komut paleti ve kısayol penceresi bu listeden üretilir.
   `AppAction`, dokümanı değiştiren `Command`'dan ayrı bir kavramdır: bir eylem çalışınca
   genellikle bir veya daha çok `Command` üretir; undo/redo `Command` düzeyinde kalır.
2. **Kısayolları uygulama yönetir.** Editör `createEditor(..., { shortcuts: false })` ile
   kurulur; araç harfleri, Delete, Esc ve Ctrl+A'yı işlemez, bunlar eylem olarak tanımlanır
   (`editor.selectAll`, `deleteSelection`, `clearSelection`, `setTool`). Editörde yalnızca
   araca özgü tuşlar kalır (ok tuşlarıyla kaydırma, Kalem'de Esc ile iptal); bunlar eylem
   eşlemesinden önce sorulur.
3. **Kısayol metni düzenden bağımsız.** `eventToShortcut` harf ve rakamları fiziksel tuştan
   (`KeyboardEvent.code`) okur: Türkçe Q klavyede Shift+1 "!" değil "1" olur. Cmd, Ctrl
   sayılır. Biçim `Ctrl+Alt+Shift+Tuş`.
4. **Kullanıcının değiştirdikleri yalnızca fark olarak saklanır** (`ShortcutOverrides`:
   eylem kimliği → kısayollar). Varsayılan değişirse değiştirmemiş kullanıcılar yenisini alır.
5. **Tercihler localStorage'da** (`app/src/preferences.ts`, `kare.` önekiyle): kısayollar,
   panel yerleşimi, tema, performans göstergesi, turun görüldüğü. Dokümana ait değildir ve
   dosyaya yazılmaz; erişilemezse varsayılanlarla çalışılır.
6. **Komut paleti Ctrl+Space'te** (Ctrl+K değil; kullanıcı tercihi). Metin alanındayken de
   çalışan eylemler `global` işaretlidir (Kaydet, Aç, Dışa aktar, palet).

## Sonuçlar

- Yeni bir komut eklemek tek bir eylem kaydıdır; menüde, palette ve kısayol penceresinde
  kendiliğinden görünür.
- Ctrl+Space bazı sistemlerde giriş dilini değiştirir (Windows IME, macOS giriş kaynağı).
  Çakışırsa kullanıcı paleti Klavye kısayolları penceresinden başka tuşa atayabilir.
- Tarayıcının kendi kısayollarıyla çakışan atamalar (Ctrl+D yer imi, Ctrl+H geçmiş)
  `preventDefault` ile alınır; Ctrl+W, Ctrl+T gibi tarayıcının bırakmadıkları atanabilir ama
  çalışmaz.
