import { useContext, type ReactNode } from "react";
import { InFloatingPanel } from "./FloatingPanel";
import { usePreference } from "../preferences";

interface PanelSectionProps {
  /** Açık/kapalı durumu bu adla saklanır. */
  id: string;
  title: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Yan paneldeki katlanabilir bölüm. Başlığa tıklayınca içerik gizlenir/gösterilir; durum
 * tarayıcıda saklanır, böylece az kullanılan bölümler kapalı kalır.
 */
export function PanelSection({ id, title, className = "", children }: PanelSectionProps) {
  const [collapsed, setCollapsed] = usePreference(`section.${id}.collapsed`, false);
  const floating = useContext(InFloatingPanel);
  // Yüzen panelde başlık pencerenindir; bölüm başlıksız ve hep açık.
  if (floating) {
    return <section className={`panel-section floating ${className}`}>{children}</section>;
  }
  return (
    <section className={`panel-section ${collapsed ? "collapsed" : ""} ${className}`}>
      <h2>
        <button
          type="button"
          className="section-toggle"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          {/* Efekt bölümündeki (details) üçgenle aynı: tarayıcının açılır/kapanır işareti. */}
          <span className="section-chevron" aria-hidden="true" />
          {title}
        </button>
      </h2>
      {!collapsed && children}
    </section>
  );
}
