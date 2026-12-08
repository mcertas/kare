// Kılavuz görüntüleri için örnek PSD (etiketli karakter).
import { writePsd } from "ag-psd";

/** Etiketli örnek PSD: gövde, kafa, iki kemikli kol, ağız switch'i, yok sayılan eskiz. */
export function taggedPsd() {
  const rect = (w, h, rgba) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) data.set(rgba, i * 4);
    return { width: w, height: h, data };
  };
  const ellipse = (w, h, rgba) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - w / 2) / (w / 2);
        const dy = (y + 0.5 - h / 2) / (h / 2);
        if (dx * dx + dy * dy <= 1) data.set(rgba, (y * w + x) * 4);
      }
    }
    return { width: w, height: h, data };
  };
  const layer = (name, left, top, imageData) => ({ name, left, top, imageData });
  return writePsd(
    {
      width: 800,
      height: 600,
      children: [
        layer("Body", 330, 260, ellipse(140, 260, [60, 110, 220, 255])),
        layer("Head", 340, 120, ellipse(120, 140, [240, 200, 160, 255])),
        {
          name: "Arm [bone]",
          children: [
            layer("shoulder [origin]", 448, 298, rect(4, 4, [255, 0, 0, 255])),
            layer("Upper arm [flex]", 445, 285, rect(130, 30, [240, 190, 150, 255])),
            {
              name: "Forearm [bone]",
              children: [
                layer("elbow [origin]", 573, 298, rect(4, 4, [255, 0, 0, 255])),
                layer("Forearm", 570, 287, rect(120, 26, [230, 180, 140, 255])),
              ],
            },
          ],
        },
        {
          name: "Mouth [switch]",
          children: [
            layer("Open", 385, 220, ellipse(30, 20, [120, 20, 20, 255])),
            layer("Closed", 380, 228, rect(40, 4, [80, 20, 20, 255])),
          ],
        },
        layer("Sketch [ignore]", 0, 0, rect(100, 100, [0, 0, 0, 80])),
      ],
    },
    { generateThumbnail: false },
  );
}
