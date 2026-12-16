/** Dosya seçtirir (gizli `input`); vazgeçilirse `null`. */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.hidden = true;
    const done = (file: File | null) => {
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => done(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => done(null));
    // iPad Safari belgeye eklenmemiş input'un olayını göndermeyebiliyor.
    document.body.append(input);
    input.click();
  });
}
