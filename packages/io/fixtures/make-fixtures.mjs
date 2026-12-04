// Her dosya formatı sürümü için, o formatı ilk yazan yayının koduyla bir örnek dosya üretir
// ve `packages/io/test/fixtures/` altına yazar. Kullanım (depo kökünden):
//   node packages/io/fixtures/make-fixtures.mjs <geçici klasör> [etiket...]
// Her etiket geçici klasörde bir git worktree'ye açılır, bağımlılıkları kurulur ve
// `generate-fixture.mjs` orada test olarak çalıştırılır; sonra worktree silinir.
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TAGS = [
  "v0.6.0",
  "v0.8.0",
  "v0.9.0",
  "v0.10.0",
  "v0.11.0",
  "v0.12.0",
  "v0.13.0",
  "v0.14.0",
  "v2.0.0",
  "v2.24.0",
];

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../..");
const out = join(repo, "packages/io/test/fixtures");
const [temp, ...only] = process.argv.slice(2);
if (!temp) throw new Error("Usage: node make-fixtures.mjs <temp dir> [tag...]");

const sh = (command, cwd, env = {}) =>
  execSync(command, { cwd, stdio: "inherit", env: { ...process.env, ...env } });

for (const tag of only.length > 0 ? only : TAGS) {
  const tree = join(resolve(temp), `kare-${tag}`);
  if (existsSync(tree)) sh(`git worktree remove --force "${tree}"`, repo);
  sh(`git worktree add --detach "${tree}" ${tag}`, repo);
  try {
    sh("pnpm install --frozen-lockfile --prefer-offline", tree);
    const io = join(tree, "packages/io");
    copyFileSync(join(here, "generate-fixture.mjs"), join(io, "test/zz-fixture.test.mjs"));
    sh("npx vitest run test/zz-fixture.test.mjs", io, {
      KARE_FIXTURE_OUT: out,
      KARE_FIXTURE_TAG: tag,
    });
  } finally {
    // Windows'ta Vitest/esbuild dosyaları bir süre kilitli tutabilir: önce klasörü (yeniden
    // deneyerek) sil, sonra git'in worktree kaydını temizle.
    rmSync(tree, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
    sh("git worktree prune", repo);
  }
}
