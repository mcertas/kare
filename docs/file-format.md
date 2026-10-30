# Dosya formatı

Dosya formatı sürümü (`formatVersion`) uygulama sürümünden bağımsız bir tam sayıdır.
Her artışta bu belge güncellenir, bir migrasyon fonksiyonu ve testi eklenir.

## formatVersion 1 (taslak)

Henüz dosyaya kaydetme yok (v0.6'da gelecek); şema `packages/core/src/document.ts` içindeki
`KareDocument` tipiyle tanımlıdır ve v0.6'ya kadar değişebilir.

```json
{
  "formatVersion": 1,
  "id": "doc_x8k2m1q9z0ab",
  "meta": { "name": "Adsız", "fps": 24, "width": 1920, "height": 1080, "duration": 240 },
  "layers": [
    {
      "id": "lyr_3fj9a0c1b2de",
      "type": "vector",
      "name": "Katman 1",
      "visible": true,
      "locked": false,
      "shapes": [
        {
          "id": "shp_q1w2e3r4t5y6",
          "style": {
            "fill": "#ffc83d",
            "stroke": "#16171b",
            "strokeWidth": 4,
            "fillRule": "evenodd"
          },
          "contours": [
            {
              "id": "ctr_a1",
              "closed": true,
              "points": [
                {
                  "id": "pt_a1",
                  "x": 0,
                  "y": 0,
                  "mode": "corner",
                  "handleIn": { "x": 0, "y": 0 },
                  "handleOut": { "x": 0, "y": 0 }
                },
                {
                  "id": "pt_a2",
                  "x": 100,
                  "y": 0,
                  "mode": "smooth",
                  "handleIn": { "x": -20, "y": -30 },
                  "handleOut": { "x": 40, "y": 60 }
                },
                {
                  "id": "pt_a3",
                  "x": 50,
                  "y": 80,
                  "mode": "auto",
                  "handleIn": { "x": 0, "y": 0 },
                  "handleOut": { "x": 0, "y": 0 }
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

- `layers`: alttan üste çizim sırası. `shapes`: aynı katmanda alttan üste.
- Noktalar dünya koordinatındadır (katman dönüşümü v0.4'te gelecek).
- Kollar (`handleIn`, `handleOut`) noktaya göre bağıldır; sıfır vektör kol yok demektir. İki
  komşu kol da sıfırsa parça düz çizgidir, değilse kübik bezierdir.
- `mode`: `corner` (kollar bağımsız), `smooth` (aynı doğrultu), `symmetric` (ayna), `auto`
  (kollar komşulardan hesaplanır; kayıtlı kollar yok sayılır).
- Kapalı konturda son nokta ilk noktaya bağlanır. Yalnızca kapalı konturlar doldurulur; bir
  şeklin tüm kapalı konturları birlikte, `fillRule`'a göre doldurulur (iç kontur delik olabilir).
- Renkler `#rrggbb`; `fill` veya `stroke` için `null` "yok" demektir.
