# Klavye kısayolları

<!-- docs/shortcuts.md'nin çevirisi (o dosya uygulamadan üretilir). Kısayol sütunları
     packages/app/test/shortcutDocs.test.ts ile karşılaştırılır; İngilizce liste değişince
     bu dosyayı da güncelleyin. -->

Bunlar varsayılan kısayollardır. **Help → Keyboard Shortcuts…** (<kbd>Ctrl+/</kbd>) penceresinden
değiştirebilirsiniz; macOS'ta <kbd>Ctrl</kbd>, <kbd>Cmd</kbd> demektir. Her komut komut
paletinde de vardır.

## Araçlar

| Araç             | Tuş          | Nasıl kullanılır                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Select           | <kbd>V</kbd> | Tıklama: bir nokta seçer. Dolguya tıklama: şeklin tamamını seçer. Bir metne ya da nota tıklama: seçer; taşımak için sürükleyin. Shift: seçime ekler/seçimden çıkarır. Boş alanda sürükleme: kutuyla seçer. Seçimi sürükleme: taşır.                                                                                                                                      |
| Lasso            | <kbd>3</kbd> | Bir alanın içindeki noktaları seçer: serbest çizgi, dikdörtgen, elips ya da çokgen (biçimi seçenek çubuğunda seçin; çokgende köşelere tıklayın, kapatmak için ilk köşeye tıklayın ya da Enter'a basın). Shift: seçime ekler, Alt: seçimden çıkarır. Bir kemik katmanının içindeki çizimde bir kemiği seçmek için Ctrl+tıklayın, sonra seçenek çubuğunda Bind'a tıklayın. |
| Pivot            | <kbd>1</kbd> | Etkin katmanın pivotunu, yani çevresinde döndüğü ve ölçeklendiği merkezi yerleştirmek için tıklayın ya da sürükleyin. Katman olduğu yerde kalır. Center pivot (katman ayarları) onu yeniden ortaya koyar.                                                                                                                                                                |
| Add Point        | <kbd>A</kbd> | Tıklama: bir nokta ekler ve öncekine bağlar. Bir çizgiye tıklama: araya nokta ekler. İlk noktaya tıklama: şekli kapatır ve doldurur. Esc: çizimi bitirir.                                                                                                                                                                                                                |
| Pencil           | <kbd>P</kbd> | Serbest çizmek için sürükleyin; bırakınca yumuşak bir eğri olur. Şekli kapatıp doldurmak için başladığınız yere dönün. Esc: çizimden vazgeçer.                                                                                                                                                                                                                           |
| Curve            | <kbd>C</kbd> | Seçili bir noktanın tutamak ucunu sürükleme: eğriyi büker. Alt+sürükleme: tutamakları ayırır. Bir noktadan Alt+sürükleme: tutamak çeker. Bir noktayı sürükleme: taşır.                                                                                                                                                                                                   |
| Rectangle        | <kbd>R</kbd> | Dikdörtgen çizmek için sürükleyin. Shift: kare. Alt: merkezden çizer.                                                                                                                                                                                                                                                                                                    |
| Ellipse          | <kbd>E</kbd> | Elips çizmek için sürükleyin. Shift: daire. Alt: merkezden çizer.                                                                                                                                                                                                                                                                                                        |
| Triangle         | <kbd>Z</kbd> | Üçgen çizmek için sürükleyin. Shift: eni boyuna eşit. Alt: merkezden çizer.                                                                                                                                                                                                                                                                                              |
| Polygon          | <kbd>Y</kbd> | Düzgün çokgen çizmek için sürükleyin; kenar sayısını panelde ayarlayın. Shift: eşit boyut. Alt: merkezden çizer.                                                                                                                                                                                                                                                         |
| Text             | <kbd>F</kbd> | Yeni metin için tuvale tıklayıp yazın; var olan metni düzenlemek için ona tıklayın. Enter ya da Esc bitirir, Shift+Enter yeni satır açar. Yazı tipi, boyut, renk ve Reveal (daktilo) metnin Text bölümündedir.                                                                                                                                                           |
| Move             | <kbd>T</kbd> | Herhangi bir yerde sürükleme: seçili noktaları taşır. Seçim yoksa tıklanan nokta, şekil, metin ya da not taşınır (metin ya da not katmanında herhangi bir yerde sürükleyin). Ok tuşları: 1 birim, Shift ile 10.                                                                                                                                                          |
| Rotate           | <kbd>2</kbd> | Seçili noktaları merkezlerinin çevresinde döndürmek için sürükleyin (Shift: 15°'lik adımlar). Hiçbir şey seçili değilse seçmek için bir şekle tıklayın ya da etkin katmanı pivotunun çevresinde döndürmek için başka bir yerde sürükleyin.                                                                                                                               |
| Paint Bucket     | <kbd>B</kbd> | Şeklin içine tıklama: dolgu rengini uygular. Çizgilerle çevrili boş bir alana tıklama: onu yeni bir şekille doldurur (çizgilerdeki küçük boşluklar kapatılır). Bir çizgiye tıklama ya da Shift: çizgi rengini uygular. Alt+tıklama: şeklin renklerini alır.                                                                                                              |
| Gradient         | <kbd>U</kbd> | Gradyanını baştan sona ayarlamak için bir şeklin üzerinde sürükleyin; gradyanı olmayan bir şekil dolgu renginden beyaza giden bir gradyan alır. Ayarlamak için yuvarlak uçları sürükleyin. Shift: 15°'lik adımlar. Fill kutusunda Linear ya da Radial'ı seçip renkleri düzenleyin.                                                                                       |
| Blob             | <kbd>O</kbd> | Dolgu rengiyle dolu bir şekil boyamak için sürükleyin. Aynı renkte çizgisiz bir şekle değen darbeler onunla birleşir. [ ve ] fırça boyutunu değiştirir.                                                                                                                                                                                                                  |
| Erase            | <kbd>X</kbd> | Silmek için şekillerin üzerinde sürükleyin: dolu alanlar kesilip çıkarılır, çizgiler sildiğiniz yerden bölünür. [ ve ] silgi boyutunu değiştirir.                                                                                                                                                                                                                        |
| Paint Brush      | <kbd>5</kbd> | Raster katmanda çizgi rengiyle piksel boyar (kalem basıncı inceltir). Size (ya da [ ve ]) fırça boyutunu ayarlar.                                                                                                                                                                                                                                                        |
| Raster Eraser    | <kbd>6</kbd> | Raster katmanda piksel siler (Düz çizgide yuvarlak). Fırçalar panelinde silgiye ayrı fırça seçilmezse Boya Fırçası’nınkini kullanır. Size (ya da [ ve ]) silgi boyutunu ayarlar.                                                                                                                                                                                         |
| Smudge           | <kbd>8</kbd> | Raster katmanda pikselleri yayar: fırçanın altındaki renkleri sürükler (kalem basıncı inceltir). Fırçalar panelinde ayrı fırça seçilmezse Boya Fırçası’nınkini kullanır; Strength rengin ne kadar uzağa taşınacağını ayarlar. Size (ya da [ ve ]) boyutu ayarlar.                                                                                                        |
| Line Width       | <kbd>I</kbd> | Çizgiyi orada kalınlaştırmak için bir noktayı sağa, inceltmek için sola sürükleyin. Seçili noktalar birlikte değişir. ] yumuşak seçimi açar (yakındaki noktalar daha az değişir) ve büyütür, [ küçültür ya da kapatır. Pencil ile çizerken kalem basıncı kalınlığı belirler.                                                                                             |
| Hide Edge        | <kbd>H</kbd> | Gizlemek için iki nokta arasındaki çizgiye tıklayın; dolgu kalır. Göstermek için gizli çizgiye yeniden tıklayın. İmlecin altındaki çizgi vurgulanır.                                                                                                                                                                                                                     |
| Delete Edge      | <kbd>D</kbd> | Silmek için iki nokta arasındaki çizgiye tıklayın. Kapalı bir şekil orada açılır ve dolgusunu kaybeder; açık bir çizgi ikiye bölünür. Dolguyu koruyup yalnızca çizgiyi gizlemek için Hide Edge'i (H) kullanın.                                                                                                                                                           |
| Weld             | <kbd>J</kbd> | Bir noktayı başka bir noktanın üstüne sürükleyip birleştirmek için bırakın. Bir çizginin iki ucunu birleştirmek şekli kapatır ve doldurur; iki çizginin uçlarını birleştirmek tek çizgi yapar. Öteki noktalar yalnızca hedefin üstüne konur.                                                                                                                             |
| Magnet           | <kbd>Q</kbd> | Bir çizimin herhangi bir yerinde sürükleyin: yakındaki noktalar, tuttuğunuz yerden uzaklaştıkça daha az olmak üzere izler. Daire erişimi gösterir; [ ve ] boyutunu değiştirir.                                                                                                                                                                                           |
| Liquify          | <kbd>7</kbd> | Çizimi yeniden biçimlendirmek için fırçayı üzerinde gezdirin: Push fırçayla birlikte iter, Twirl döndürür, Pinch toplar (Alt: ters yöne). Daire fırçayı gösterir; [ ve ] boyutunu değiştirir.                                                                                                                                                                            |
| Simplify         | <kbd>K</kbd> | Görünüşünü koruyarak gereksiz noktalarını kaldırmak için bir şekle tıklayın; daha da sadeleştirmek için yeniden tıklayın. Şekil seçiliyse seçili bütün şekiller sadeleşir. [ ve ] etkiyi yumuşatır ya da güçlendirir. Elle bükülmüş noktalar korunur.                                                                                                                    |
| Transform Layer  | <kbd>L</kbd> | Etkin katmanı sürükleme: taşır. Köşe: ölçekler. Üst tutamak: döndürür (Shift: 15°). Artı: pivotu taşır.                                                                                                                                                                                                                                                                  |
| Add Bone         | <kbd>N</kbd> | Kemik katmanında kemik çizmek için sürükleyin. Yeni kemik seçili kemiğe bağlanır; yeni bir zincire başlamak için önce Esc'ye basın. Alt+tıklama: noktaları tutup oynatmak için bir raptiye kemik (uzunluksuz) ekler.                                                                                                                                                     |
| Manipulate Bones | <kbd>M</kbd> | Seçmek için bir kemiğe tıklayın. Döndürmek için sürükleyin (Shift: 15°'lik adımlar), Squash & stretch açıksa döndürüp çizimle birlikte uzatmak için ucundaki tutamağı sürükleyin, ebeveyni de izlerken ucunu çekmek için Ctrl+sürükleyin (IK), yalnızca uzunluğunu değiştirmek için Alt+sürükleyin, taşımak için yuvarlak ucunu sürükleyin. Çocuk kemikler izler.        |
| Bone Strength    | <kbd>S</kbd> | Seçmek için bir kemiğe tıklayın, sonra gölgeli etki alanını büyütmek ya da küçültmek için ondan uzağa ya da ona doğru sürükleyin. Esnek bağlı şekiller, alanlarının içinde bulundukları kemikleri izler.                                                                                                                                                                 |
| Paint Weights    | <kbd>W</kbd> | Kemik katmanının içindeki bir katmanda: seçili kemiğin bu noktaları daha çok oynatması için boyayın (Alt: daha az). Kırmızı = kemiği tamamen izler, mavi = hiç izlemez. Kemiği seçmek için Ctrl+tıklayın; [ ve ] fırça boyutunu değiştirir.                                                                                                                              |
| Warp Mesh        | <kbd>G</kbd> | Bir warp katmanı seçin, sonra içindeki her şeyi bükmek için ızgara noktalarını sürükleyin. Shift+tıklama seçime ekler; kutuyla seçmek için boş alanda sürükleyin. ] yumuşak seçimi açar (yakındaki noktalar daha az izler) ve büyütür, [ küçültür ya da kapatır. Bükülmeyi bir kadranla yönetmek için bir aksiyon düzenleyin.                                            |
| Camera           | <kbd>4</kbd> | Sürükleme: kamerayı taşır (sahne fareyi izler). Alt+yukarı/aşağı sürükleme: yakınlaştırır/uzaklaştırır. Ctrl+sürükleme: kamerayı sayfa merkezi çevresinde döndürür (Shift: 15°'lik adımlar). Katmanlardaki gibi 0'dan sonraki karelerde anahtar oluşturur.                                                                                                               |
| Perspective      | <kbd>9</kbd> | Perspektif kılavuzunu yerleştirmek için bir kaçış noktasını ya da ufku sürükleyin; kılavuz yoksa tıklayınca eklenir. Seçenek çubuğundan 1, 2 ya da 3 nokta seçin. Shift: yalnızca yatay ya da dikey taşır. View → Snap to Perspective açıkken Kalem, Boya Fırçası ve Raster Silgi çizgileri kılavuzu izler (Alt: serbest çizim).                                         |

Ok tuşları seçili noktaları 1 birim kaydırır (<kbd>Shift</kbd>: 10).

## File (Dosya)

| Komut                  | Kısayol                 |
| ---------------------- | ----------------------- |
| New                    | —                       |
| Open…                  | <kbd>Ctrl+O</kbd>       |
| Save                   | <kbd>Ctrl+S</kbd>       |
| Save As…               | <kbd>Ctrl+Shift+S</kbd> |
| Document Settings…     | —                       |
| Import SVG…            | —                       |
| Import PSD…            | —                       |
| Import Image Sequence… | —                       |
| Import Video…          | —                       |
| Import Brushes…        | —                       |
| Reimport PSD…          | —                       |
| Import Audio…          | —                       |
| Export…                | <kbd>Ctrl+E</kbd>       |
| Preview                | —                       |

## Edit (Düzen)

| Komut      | Kısayol                                         |
| ---------- | ----------------------------------------------- |
| Undo       | <kbd>Ctrl+Z</kbd>                               |
| Redo       | <kbd>Ctrl+Y</kbd> ya da <kbd>Ctrl+Shift+Z</kbd> |
| Cut        | <kbd>Ctrl+X</kbd>                               |
| Copy       | <kbd>Ctrl+C</kbd>                               |
| Paste      | <kbd>Ctrl+V</kbd>                               |
| Duplicate  | <kbd>Ctrl+D</kbd>                               |
| Delete     | <kbd>Delete</kbd> ya da <kbd>Backspace</kbd>    |
| Select All | <kbd>Ctrl+A</kbd>                               |
| Deselect   | <kbd>Escape</kbd>                               |

## Oynatma

| Komut          | Kısayol                                 |
| -------------- | --------------------------------------- |
| Play / Pause   | <kbd>Enter</kbd> ya da <kbd>Space</kbd> |
| Previous Frame | <kbd>,</kbd>                            |
| Next Frame     | <kbd>.</kbd>                            |
| First Frame    | <kbd>Home</kbd>                         |
| Last Frame     | <kbd>End</kbd>                          |

## Animation (Animasyon)

| Komut                            | Kısayol                |
| -------------------------------- | ---------------------- |
| New Drawing at Frame             | <kbd>Shift+N</kbd>     |
| Duplicate Drawing at Frame       | <kbd>Alt+Shift+N</kbd> |
| Previous Drawing                 | <kbd>Shift+,</kbd>     |
| Next Drawing                     | <kbd>Shift+.</kbd>     |
| Auto-Color from Previous Drawing | —                      |
| Auto-Color Following Drawings    | —                      |
| Add Marker at Frame              | <kbd>Shift+M</kbd>     |
| Next Marker                      | <kbd>Alt+.</kbd>       |
| Previous Marker                  | <kbd>Alt+,</kbd>       |
| Toggle Onion Skin                | <kbd>Shift+O</kbd>     |
| Actions…                         | —                      |
| Poses…                           | —                      |
| Exposure Sheet…                  | —                      |

## Layer (Katman)

| Komut                          | Kısayol           |
| ------------------------------ | ----------------- |
| New Layer                      | —                 |
| New Group                      | —                 |
| Duplicate Layer                | —                 |
| Delete Layer                   | —                 |
| Group Layer                    | <kbd>Ctrl+G</kbd> |
| Convert to Symbol…             | —                 |
| Particles from Selected Shapes | —                 |
| Follow Path…                   | —                 |
| Layer Time…                    | —                 |
| Depth (Parallax)…              | —                 |
| Blend & Effects…               | —                 |
| Raise Layer                    | <kbd>Ctrl+]</kbd> |
| Lower Layer                    | <kbd>Ctrl+[</kbd> |
| Layer Comps…                   | —                 |

## View (Görünüm)

| Komut                       | Kısayol               |
| --------------------------- | --------------------- |
| Fit to Screen               | <kbd>Shift+1</kbd>    |
| Zoom In                     | <kbd>=</kbd>          |
| Zoom Out                    | <kbd>-</kbd>          |
| Actual Size (100%)          | <kbd>Shift+0</kbd>    |
| Rotate View Left            | <kbd>Shift+4</kbd>    |
| Rotate View Right           | <kbd>Shift+6</kbd>    |
| Reset View Rotation         | <kbd>Shift+5</kbd>    |
| Toggle Light/Dark Theme     | —                     |
| Use System Theme            | —                     |
| Language: English           | —                     |
| Language: Türkçe            | —                     |
| Toggle Grid                 | <kbd>'</kbd>          |
| Toggle Snap to Grid         | <kbd>Shift+'</kbd>    |
| Show Perspective            | —                     |
| Snap to Perspective         | —                     |
| Toggle Motion Path          | <kbd>Shift+P</kbd>    |
| Show All Points             | —                     |
| Show Performance Stats      | —                     |
| Toggle GPU Drawing (WebGPU) | —                     |
| Toggle Tablet Layout        | —                     |
| Toggle Left-Handed Layout   | —                     |
| Command Palette…            | <kbd>Ctrl+Space</kbd> |

## Window (Pencere)

| Komut             | Kısayol           |
| ----------------- | ----------------- |
| Brushes…          | —                 |
| Color Palette…    | —                 |
| Toggle Side Panel | —                 |
| Toggle Timeline   | —                 |
| Toggle History    | <kbd>Ctrl+H</kbd> |
| Toggle Library    | —                 |
| Reset Layout      | —                 |

## Help (Yardım)

| Komut                         | Kısayol           |
| ----------------------------- | ----------------- |
| Keyboard Shortcuts…           | <kbd>Ctrl+/</kbd> |
| Show Tour                     | —                 |
| Check for Updates…            | —                 |
| Toggle Automatic Update Check | —                 |
| Toggle Beta Updates           | —                 |
| Open Example: Bouncing Ball   | —                 |
| Open Example: Candle Flame    | —                 |
| Open Example: Waving Arm      | —                 |
| Open Example: Head Turn       | —                 |
| Open Example: Talking Head    | —                 |
| Open Example: Dress Up        | —                 |
| Open Example: Cat Tail        | —                 |
| Open Example: Camera Pan      | —                 |
