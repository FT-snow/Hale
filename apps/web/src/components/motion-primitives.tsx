import type { ReactNode } from "react";

/**
 * Quiet page entrance. The animation lives in CSS (`.page-enter`) so content is
 * always visible without JavaScript and whenever motion is reduced.
 */
export function PageEnter({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`page-enter ${className}`.trim()}>{children}</div>;
}
