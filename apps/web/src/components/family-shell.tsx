"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, CalendarDays, HeartHandshake, House, Leaf, MessageCircle, Search, Settings, Sparkles, Users } from "lucide-react";
import { useWorkspace } from "./providers";
import { PatientSwitcher } from "./patient-switcher";
import { AppearanceMenu } from "./appearance";
import { MoreSheet } from "./navigation-more";

const navigation = [
  { label: "Overview", mobileLabel: "Home", href: "/family/overview", Icon: House },
  { label: "Calendar", mobileLabel: "Dates", href: "/family/calendar", Icon: CalendarDays },
  { label: "Conversations", mobileLabel: "Chats", href: "/family/conversations", Icon: MessageCircle },
  { label: "Care & Tasks", mobileLabel: "Care", href: "/family/care", Icon: HeartHandshake },
  { label: "People", href: "/family/people", Icon: Users },
  { label: "Ask Hale", href: "/family/ask", Icon: Sparkles },
  { label: "Settings", href: "/family/settings", Icon: Settings },
];

export function FamilyShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { space, patients, selectPatient, account } = useWorkspace();
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return <div className="family-app">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="masthead"><div className="page-wrap">
      <div className="masthead-top">
        <div className="masthead-left"><Link className="wordmark" href="/family/overview"><Leaf aria-hidden />hale.</Link><PatientSwitcher patient={space} patients={patients} onSelect={selectPatient} /></div>
        <div className="masthead-right">
          <Link href="/patient/today" className="masthead-link">Patient view<ArrowUpRight aria-hidden /></Link>
          <Link href="/family/conversations#conversation-search" className="masthead-link" onClick={() => document.getElementById("conversation-search")?.focus()}><Search aria-hidden />Search</Link>
          <AppearanceMenu />
          {account}
        </div>
      </div>
      <nav className="family-tabs" aria-label="Family navigation">{navigation.map(({ label, href, Icon }) => <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined}><Icon aria-hidden />{label}</Link>)}</nav>
    </div></header>
    <main id="main" className="page-wrap family-main" tabIndex={-1}>{children}</main>
    <footer className="site-footer"><div className="page-wrap"><span className="footer-brand">hale.</span><p>A personal memory aid. Not a medical service.</p></div></footer>
    <nav className="bottom-nav family-bottom-nav" aria-label="Family navigation">
      {navigation.slice(0, 4).map(({ label, mobileLabel, href, Icon }) => <Link key={href} href={href} aria-label={mobileLabel === "Home" ? "Home, overview" : `${mobileLabel}, ${label}`} aria-current={isCurrent(href) ? "page" : undefined}><Icon aria-hidden /><span>{mobileLabel}</span></Link>)}
      <MoreSheet
        items={[...navigation.slice(4).map(({ label, href, Icon }) => ({ label, href, Icon, current: isCurrent(href) })), { label: "Patient view", href: "/patient/today", Icon: ArrowUpRight }]}
        current={navigation.slice(4).some(({ href }) => isCurrent(href))}
      />
    </nav>
  </div>;
}
