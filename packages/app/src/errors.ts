// Hata raporu: yalnızca kullanıcının panosuna kopyalanır, hiçbir yere gönderilmez. Çizimin
// içeriği (doküman) rapora girmez; sürüm, tarayıcı ve hatanın kendisi girer.

export interface ErrorReportInput {
  readonly version: string;
  readonly userAgent: string;
  readonly time: Date;
  readonly error: unknown;
  /** React'in bileşen yığını (hata bir bileşende olduysa). */
  readonly componentStack?: string | null;
}

/** Hatanın kısa açıklaması (ad ve ileti). */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error) ?? String(error);
  } catch {
    return String(error);
  }
}

/** Panoya kopyalanacak düz metin rapor. */
export function errorReport({
  version,
  userAgent,
  time,
  error,
  componentStack,
}: ErrorReportInput): string {
  const lines = [
    "kare error report",
    `Version: ${version}`,
    `Time: ${time.toISOString()}`,
    `Browser: ${userAgent}`,
    "",
    `Error: ${errorMessage(error)}`,
  ];
  if (error instanceof Error && error.stack) lines.push("", "Stack:", error.stack.trim());
  if (componentStack) lines.push("", "Components:", componentStack.trim());
  return lines.join("\n");
}

/**
 * Tarayıcının bildirdiği ama uygulamayı bozmayan hatalar: kullanıcıya gösterilmez (ör.
 * ResizeObserver döngü uyarısı, kullanıcının iptal ettiği dosya seçimi).
 */
export function isHarmless(error: unknown): boolean {
  const message = errorMessage(error);
  return (
    message.includes("ResizeObserver loop") ||
    (error instanceof DOMException && error.name === "AbortError")
  );
}
