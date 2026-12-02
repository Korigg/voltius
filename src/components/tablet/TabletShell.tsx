import DesktopShell from "@/components/layout/DesktopShell";

/**
 * First iPad presentation layer.
 *
 * The desktop workspace already owns the mature host/session/pane/inspector
 * composition and all domain state. Reuse it rather than fork those systems.
 * The tablet-scoped styles progressively collapse secondary chrome when the
 * iPad window is narrowed by Split View or Stage Manager.
 *
 * This is deliberately a thin adapter: tablet-specific navigation and
 * touch-first panel affordances can evolve here without changing DesktopShell
 * or the existing iPhone MobileShell.
 */
export default function TabletShell() {
  return (
    <div
      data-tablet-shell
      className="tablet-shell flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      style={{
        paddingTop: "var(--vt-safe-top)",
        paddingRight: "var(--vt-safe-right)",
        paddingBottom: "var(--vt-safe-bottom)",
        paddingLeft: "var(--vt-safe-left)",
      }}
    >
      <style>{TABLET_SHELL_STYLES}</style>
      <DesktopShell />
    </div>
  );
}

const TABLET_SHELL_STYLES = `
  .tablet-shell,
  .tablet-shell [data-shell-body],
  .tablet-shell [data-shell-content] {
    min-width: 0;
    min-height: 0;
  }

  /* The desktop window controls have no meaning in an iPad application. */
  .tablet-shell [data-tauri-drag-region="deep"] > div:last-child {
    display: none !important;
  }

  /* Keep the terminal as the primary surface in compact iPad windows. */
  @media (max-width: 1100px) {
    .tablet-shell [data-testid="host-sessions-panel"] {
      display: none !important;
    }
    .tablet-shell [data-shell-content] {
      padding-right: 0 !important;
    }
  }

  /* In narrow Split View, let the workspace use the full available width. */
  @media (max-width: 760px) {
    .tablet-shell [data-shell-body] {
      min-width: 0;
    }
    .tablet-shell [data-shell-body] > aside:first-child {
      width: 3.5rem !important;
    }
    .tablet-shell [data-shell-content] {
      min-width: 0;
      overflow: hidden;
    }
  }

  /* Touch targets should not depend on hover-only styling. */
  .tablet-shell button,
  .tablet-shell [role="button"] {
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }

  .tablet-shell button {
    min-height: 2.75rem;
  }

  .tablet-shell [data-shell-content] {
    overscroll-behavior: contain;
  }
`;
