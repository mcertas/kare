import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { t } from "../i18n";

// Uygulamanın kendi soru pencereleri. Tarayıcının confirm/alert/prompt pencereleri bazı
// ortamlarda (ör. bir uygulamanın içine gömülü tarayıcı) hiç gösterilmeden "hayır" döner;
// bu yüzden kare onları kullanmaz.

interface DialogOptions {
  /** Onay düğmesinin yazısı; varsayılan "OK". */
  readonly confirm?: string;
  /** İptal düğmesinin yazısı; `null` = iptal düğmesi yok (yalnızca bilgi). */
  readonly cancel?: string | null;
  /** Seçilebilir metin (ör. kopyalanacak hata raporu). */
  readonly text?: string;
  /** Üçüncü düğme (ör. "Kaydetme"); iptal ile onay arasında durur. */
  readonly alternate?: string;
}

/** Pencerenin hangi düğmeyle kapandığı; Escape ve dışarı tıklama `cancel` sayılır. */
export type Choice = "confirm" | "alternate" | "cancel";

interface DialogProps extends DialogOptions {
  readonly message: string;
  readonly onClose: (choice: Choice) => void;
}

function Dialog({
  message,
  confirm = t("OK"),
  cancel = t("Cancel"),
  text,
  alternate,
  onClose,
}: DialogProps) {
  const okRef = useRef<HTMLButtonElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (text !== undefined) textRef.current?.select();
    else okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose("cancel");
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, text]);

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose("cancel")}
    >
      <div
        className="modal confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-label={message}
      >
        <p className="confirm-message">{message}</p>
        {text !== undefined && (
          <textarea ref={textRef} className="text-content" readOnly rows={8} value={text} />
        )}
        <div className="modal-actions">
          {cancel !== null && (
            <button type="button" onClick={() => onClose("cancel")}>
              {cancel}
            </button>
          )}
          {alternate !== undefined && (
            <button type="button" onClick={() => onClose("alternate")}>
              {alternate}
            </button>
          )}
          <button ref={okRef} type="button" className="primary" onClick={() => onClose("confirm")}>
            {confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

function open(message: string, options: DialogOptions): Promise<Choice> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    // Pencere kapanınca odak, açılmadan önceki öğeye döner.
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const close = (choice: Choice) => {
      root.unmount();
      host.remove();
      previous?.focus();
      resolve(choice);
    };
    root.render(<Dialog message={message} {...options} onClose={close} />);
  });
}

/** Evet/hayır sorusu; kullanıcı onaylarsa `true`. */
export function askConfirm(
  message: string,
  options: { confirm?: string; cancel?: string } = {},
): Promise<boolean> {
  return open(message, options).then((choice) => choice === "confirm");
}

/** Üç seçenekli soru (ör. Kaydet / Kaydetme / İptal). */
export function askChoice(
  message: string,
  options: { confirm: string; alternate: string; cancel?: string },
): Promise<Choice> {
  return open(message, options);
}

/** Yalnızca bilgi veren pencere. */
export function showAlert(message: string): Promise<void> {
  return open(message, { cancel: null }).then(() => undefined);
}

/** Seçilebilir metinli pencere (ör. panoya kopyalanamayan rapor). */
export function showText(message: string, text: string): Promise<void> {
  return open(message, { cancel: null, confirm: t("Close"), text }).then(() => undefined);
}
