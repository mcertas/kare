import { strFromU8 } from "fflate";

// Örnek dosyalar (fixtures/) Node'da okunur. io paketi Node tiplerine bağımlı olmasın diye
// yalnızca gereken kısım burada tanımlıdır; testler her zaman Node'da çalışır.
interface NodeFs {
  readFileSync(path: string): Uint8Array;
  readdirSync(path: string): string[];
}
declare const process: { getBuiltinModule(id: "node:fs"): NodeFs };

const fs = process.getBuiltinModule("node:fs");
const dir = `${import.meta.dirname}/fixtures`;

/** Klasördeki örnek dosyaların adları (sıralı). */
export function fixtureNames(): string[] {
  return fs.readdirSync(dir).sort();
}

export function readFixture(name: string): Uint8Array {
  return fs.readFileSync(`${dir}/${name}`);
}

export function readFixtureText(name: string): string {
  return strFromU8(readFixture(name));
}

declare global {
  interface ImportMeta {
    readonly dirname: string;
  }
}
