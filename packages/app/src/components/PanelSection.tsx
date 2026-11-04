import type { ReactNode } from "react";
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
