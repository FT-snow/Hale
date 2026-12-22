"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { MoreHorizontal } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";

export type MoreLink = { href: string; label: string; Icon: LucideIcon; current?: boolean };

export function MoreSheet({ items, current = false }: { items: MoreLink[]; current?: boolean }) {
  return <Sheet>
    <SheetTrigger asChild><button type="button" aria-current={current ? "page" : undefined}><MoreHorizontal aria-hidden /><span>More</span></button></SheetTrigger>
    <SheetContent side="bottom">
      <SheetHeader><SheetTitle>More pages</SheetTitle><SheetDescription>People, Ask Hale, settings, and the patient view.</SheetDescription></SheetHeader>
      <nav className="more-link-list" aria-label="More pages">{items.map(({ href, label, Icon, current: active }) => <SheetClose key={href} asChild><Link className="more-link" href={href} aria-current={active ? "page" : undefined}><Icon aria-hidden /><span>{label}</span></Link></SheetClose>)}</nav>
    </SheetContent>
  </Sheet>;
}
