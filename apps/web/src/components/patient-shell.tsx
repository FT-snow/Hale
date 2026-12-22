"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, CalendarDays, HeartHandshake, House, Leaf, MessageCircle, MoreHorizontal, Settings, Share, Smartphone, Users, X } from "lucide-react";
import { dateLabel } from "@hale/contracts/time";
import { useWorkspace } from "./providers";
import { RecorderCard, RecordingProvider, useRecordingController } from "./recorder";
import { AppearanceMenu } from "./appearance";
import { Button } from "./ui/button";
import { PatientBackLink, PatientTileButton, PatientTileLink } from "./patient-ui";

interface DeferredInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function PatientShell({ children }: { children: React.ReactNode }) {
  const { space } = useWorkspace();
  return <RecordingProvider key={space.id}><PatientFrame>{children}</PatientFrame></RecordingProvider>;
}

function PatientFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { today } = useWorkspace();
  const capture = useRecordingController();
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [installing, setInstalling] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installStateReady, setInstallStateReady] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [offline, setOffline] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const isToday = pathname === "/patient/today" || pathname === "/patient";
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.dataset.patientApp;
    html.dataset.patientApp = "true";
    return () => {
      if (previous === undefined) delete html.dataset.patientApp;
      else html.dataset.patientApp = previous;
    };
  }, []);
  useEffect(() => {
    const connection = () => setOffline(!navigator.onLine);
    const standalone = () => {
      const iosNavigator = navigator as Navigator & { standalone?: boolean };
      setIsInstalled(window.matchMedia("(display-mode: standalone)").matches || iosNavigator.standalone === true);
      setInstallStateReady(true);
    };
    const iosDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const rememberInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
    };
    const installed = () => { setIsInstalled(true); setInstallPrompt(null); };
    const initialStateTimer = window.setTimeout(() => {
      connection();
      standalone();
      setIsIos(iosDevice);
    }, 0);
    window.addEventListener("online", connection); window.addEventListener("offline", connection);
    window.addEventListener("beforeinstallprompt", rememberInstallPrompt);
    window.addEventListener("appinstalled", installed);
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/patient/sw.js", { scope: "/patient/", updateViaCache: "none" }).catch(() => {});
    }
    return () => {
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      window.removeEventListener("beforeinstallprompt", rememberInstallPrompt);
      window.removeEventListener("appinstalled", installed);
      window.clearTimeout(initialStateTimer);
    };
  }, []);
  useEffect(() => {
    const closeMore = () => setMoreOpen(false);
    window.addEventListener("popstate", closeMore);
    return () => window.removeEventListener("popstate", closeMore);
  }, []);
  async function installApp() {
    if (!installPrompt) { setShowGuide((visible) => !visible); return; }
    setInstalling(true);
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") setIsInstalled(true);
    } finally { setInstalling(false); }
  }
  const familyWebsiteClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const snapshot = capture?.getSnapshot();
    if (snapshot && (["starting", "recording"].includes(snapshot.phase) || snapshot.segments.length > 0) && !window.confirm("Leaving the patient experience stops recording and discards unsent audio. Download or upload any segments first. Leave anyway?")) { event.preventDefault(); return; }
    setMoreOpen(false);
  };
  const navigation = [{ href: "/patient/today", label: "Today", icon: House }, { href: "/patient/ask", label: "Ask Hale", icon: MessageCircle }, { href: "/patient/memories", label: "Memories", icon: CalendarDays }];
  const isCurrent = (href: string) => pathname === href || (href === "/patient/memories" && pathname.includes("/conversations/"));
  const isTab = navigation.some(({ href }) => isCurrent(href));
  const wide = pathname === "/patient/memories" || pathname.includes("/conversations/");
  return <div className="patient-app">
    <a className="skip-link" href="#patient-main">Skip to content</a>
    <header className="patient-header"><div>
      <Link className="wordmark" href="/patient/today" onClick={() => setMoreOpen(false)}><Leaf aria-hidden />hale.</Link>
      <p className="patient-date"><span>Today is</span> <strong>{dateLabel(today, { weekday: "long", month: "long", day: "numeric" })}</strong></p>
    </div></header>
    <main id="patient-main" className="patient-main" data-wide={wide && !moreOpen ? "true" : undefined} tabIndex={-1}>
      {offline && <p className="info-strip" role="status">You’re offline. Unsent audio is temporary. Search and live answers need a connection.</p>}
      {(!isToday || moreOpen) && <RecorderCard compact />}
      {moreOpen ? <PatientMoreScreen
        isInstalled={isInstalled}
        onNavigate={() => setMoreOpen(false)}
        onInstall={() => void installApp()}
        installing={installing}
        showGuide={showGuide}
        setShowGuide={setShowGuide}
        isIos={isIos}
        familyWebsiteClick={familyWebsiteClick}
        pathname={pathname}
      /> : <>
        {pathname.includes("/conversations/") ? <PatientBackLink href="/patient/memories" label="Back to Memories" /> : !isTab && !isToday && <PatientBackLink href="/patient/today" label="Back to Today" />}
        {children}
        {installStateReady && !isInstalled && isToday && <aside className="patient-install" aria-label="Install Hale">
          <div><strong>Hale, right on your Home Screen.</strong><p>Open it full-screen, like an app.</p></div>
          <Button type="button" variant="secondary" pending={installing} aria-expanded={installPrompt ? undefined : showGuide} onClick={() => void installApp()}>{installPrompt ? "Install Hale" : "Show me how"}</Button>
          {showGuide && <InstallGuide isIos={isIos} onClose={() => setShowGuide(false)} />}
        </aside>}
      </>}
      <p className="patient-disclaimer">A personal memory aid. Not a medical service.</p>
    </main>
    <nav className="bottom-nav patient-bottom-nav" aria-label="Patient navigation"><div>
      {navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={!moreOpen && isCurrent(href) ? "page" : undefined} onClick={() => setMoreOpen(false)}><Icon aria-hidden /><span>{label}</span></Link>)}
      <button type="button" aria-expanded={moreOpen} aria-current={!moreOpen && !isTab && !isToday ? "page" : undefined} onClick={() => { setMoreOpen((open) => !open); window.scrollTo({ top: 0 }); }}><MoreHorizontal aria-hidden /><span>More</span></button>
    </div></nav>
  </div>;
}

function PatientMoreScreen({ isInstalled, onNavigate, onInstall, installing, showGuide, setShowGuide, isIos, familyWebsiteClick, pathname }: {
  isInstalled: boolean;
  onNavigate: () => void;
  onInstall: () => void;
  installing: boolean;
  showGuide: boolean;
  setShowGuide: (show: boolean) => void;
  isIos: boolean;
  familyWebsiteClick: React.MouseEventHandler<HTMLAnchorElement>;
  pathname: string;
}) {
  const current = (href: string) => pathname === href ? "page" as const : undefined;
  return <section aria-labelledby="patient-more-title">
    <header className="page-intro"><h1 id="patient-more-title">More</h1></header>
    <div className="patient-tiles">
      <PatientTileLink href="/patient/care" icon={<HeartHandshake />} title="Care & Tasks" description="Appointments, medication records, rides" ariaCurrent={current("/patient/care")} onClick={onNavigate} />
      <PatientTileLink href="/patient/people" icon={<Users />} title="People" description="Your family and friends" ariaCurrent={current("/patient/people")} onClick={onNavigate} />
      <AppearanceMenu patient />
      <PatientTileLink href="/patient/settings" icon={<Settings />} title="Settings" description="Voice, privacy, and storage" ariaCurrent={current("/patient/settings")} onClick={onNavigate} />
      {!isInstalled && <PatientTileButton icon={<Smartphone />} title="Install Hale" description="Add Hale to your Home Screen" pending={installing} expanded={showGuide} onClick={onInstall} />}
      <PatientTileLink href="/family/overview" icon={<ArrowUpRight />} title="Family website" description="Leaves this patient view" onClick={familyWebsiteClick} />
    </div>
    {showGuide && !isInstalled && <InstallGuide isIos={isIos} onClose={() => setShowGuide(false)} />}
  </section>;
}

function InstallGuide({ isIos, onClose }: { isIos: boolean; onClose: () => void }) {
  return <section className="install-guide" aria-label="How to install Hale"><h2>Open Hale like an app.</h2>{isIos ? <p>In Safari, tap <Share aria-hidden /> Share, choose <strong>Add to Home Screen</strong>, then open Hale from its new Home Screen icon. Installation doesn’t enable background recording.</p> : <p>Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>, then open Hale from its new icon. Installation doesn’t enable background recording.</p>}<Button variant="secondary" onClick={onClose}><X aria-hidden />Close</Button></section>;
}
