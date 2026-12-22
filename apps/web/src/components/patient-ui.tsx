"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ChevronRight, LoaderCircle } from "lucide-react";

export function PatientTileLink({ href, icon, title, description, onClick, ariaCurrent }: {
  href: string;
  icon: ReactNode;
  title: string;
  description?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  ariaCurrent?: "page" | undefined;
}) {
  return <Link href={href} onClick={onClick} aria-current={ariaCurrent} className="patient-tile">
    <span className="patient-tile-icon" aria-hidden>{icon}</span>
    <span className="patient-tile-copy"><strong>{title}</strong>{description && <span>{description}</span>}</span>
    <ChevronRight className="row-chevron" aria-hidden />
  </Link>;
}

export function PatientTileButton({ icon, title, description, onClick, pending = false, expanded }: {
  icon: ReactNode;
  title: string;
  description?: string;
  onClick: () => void;
  pending?: boolean;
  expanded?: boolean;
}) {
  return <button type="button" onClick={onClick} disabled={pending} aria-busy={pending || undefined} aria-expanded={expanded} className="patient-tile">
    <span className="patient-tile-icon" aria-hidden>{pending ? <LoaderCircle className="animate-spin" /> : icon}</span>
    <span className="patient-tile-copy"><strong>{pending ? "Opening…" : title}</strong>{description && <span>{description}</span>}</span>
    <ChevronRight className="row-chevron" aria-hidden />
  </button>;
}

export function PatientBackLink({ href, label }: { href: string; label: string }) {
  return <Link className="patient-back" href={href}><ArrowLeft aria-hidden />{label}</Link>;
}
