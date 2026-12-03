import { Component, type ErrorInfo, type ReactNode } from "react";
import { errorReport, isHarmless } from "../errors";
import { showText } from "./ConfirmDialog";

import { t } from "../i18n";
interface CrashGuardProps {
  readonly version: string;
  readonly children: ReactNode;
}

interface CrashGuardState {
  readonly error: unknown;
  readonly componentStack: string | null;
  /** Arayüz bozuldu mu (bileşen hatası)? Bozulmadıysa kullanıcı devam edebilir. */
  readonly fatal: boolean;
  readonly copied: boolean;
}

const NO_ERROR: CrashGuardState = {
  error: null,
  componentStack: null,
  fatal: false,
  copied: false,
};

/**
 * Beklenmeyen hatalarda uygulamanın beyaz ekranda kalmasını önler: bir pencere hatayı söyler,
 * hata raporunu panoya kopyalatır ve sayfayı yeniden yükletir (otomatik kayıt korunur).
 * Bileşenlerdeki hatalar arayüzü bozar; olay ve söz (promise) hatalarında devam edilebilir.
 */
export class CrashGuard extends Component<CrashGuardProps, CrashGuardState> {
  override state: CrashGuardState = NO_ERROR;

  static getDerivedStateFromError(error: unknown): Partial<CrashGuardState> {
    return { error, fatal: true, copied: false };
  }

  override componentDidCatch(_error: unknown, info: ErrorInfo) {
    this.setState({ componentStack: info.componentStack ?? null });
  }

  override componentDidMount() {
    window.addEventListener("error", this.onError);
    window.addEventListener("unhandledrejection", this.onRejection);
  }

  override componentWillUnmount() {
    window.removeEventListener("error", this.onError);
    window.removeEventListener("unhandledrejection", this.onRejection);
  }

  private readonly report = (error: unknown) => {
    if (isHarmless(error) || this.state.error !== null) return;
    this.setState({ error, componentStack: null, fatal: false, copied: false });
  };

  private readonly onError = (e: ErrorEvent) => this.report(e.error ?? e.message);
  private readonly onRejection = (e: PromiseRejectionEvent) => this.report(e.reason);

  private readonly copy = async () => {
    const text = errorReport({
      version: this.props.version,
      userAgent: navigator.userAgent,
      time: new Date(),
      error: this.state.error,
      componentStack: this.state.componentStack,
    });
    try {
      await navigator.clipboard.writeText(text);
      this.setState({ copied: true });
    } catch {
      // Pano izni yoksa raporu seçilebilir metin olarak göster.
      void showText(t("Copy this error report:"), text);
    }
  };

  override render() {
    const { error, fatal, copied } = this.state;
    return (
      <>
        {!fatal && this.props.children}
        {error !== null && (
          <div className="modal-backdrop crash-backdrop">
            <div className="modal crash-dialog" role="alertdialog" aria-labelledby="crash-title">
              <h2 id="crash-title">{t("Something went wrong")}</h2>
              <p>
                {fatal
                  ? t(
                      "kare ran into an unexpected error and has to reload. Your work is autosaved in this browser and will be restored.",
                    )
                  : t(
                      "kare ran into an unexpected error. You can keep working, but save your project soon. Reloading restores your autosaved work.",
                    )}
              </p>
              <p className="hint">
                {t(
                  "The error report contains the kare version, your browser and the error itself, not your drawing. Nothing is sent anywhere; paste it into a bug report if you like.",
                )}
              </p>
              <div className="modal-actions">
                <button type="button" onClick={() => void this.copy()}>
                  {copied ? t("Copied") : t("Copy error report")}
                </button>
                {!fatal && (
                  <button type="button" onClick={() => this.setState(NO_ERROR)}>
                    {t("Continue")}
                  </button>
                )}
                <button type="button" className="primary" onClick={() => window.location.reload()}>
                  {t("Reload")}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }
}
