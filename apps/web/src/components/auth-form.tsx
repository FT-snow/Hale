"use client";

import Link from "next/link";
import { useState } from "react";
import { SignIn, SignUp, useAuth } from "@clerk/nextjs";
import { ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { AuthShell } from "./auth-shell";
import { appMode } from "@/lib/app-mode";
import { Button } from "./ui/button";
import styles from "./auth-terms.module.css";

const TERMS_VERSION = "2026-10-17";

const appearance = {
  variables: {
    colorPrimary: "var(--primary)",
    colorText: "var(--text)",
    colorTextSecondary: "var(--muted)",
    fontFamily: "inherit",
    borderRadius: "var(--radius-control)",
    fontSize: "1rem",
  },
  elements: {
    rootBox: "clerk-auth-root",
    cardBox: "clerk-auth-box",
    card: "clerk-auth-card",
    header: "clerk-auth-header",
    footer: "clerk-auth-footer",
    formFieldLabel: "clerk-auth-label",
    formFieldInput: "clerk-auth-input",
    formFieldAction: "clerk-auth-action",
    formButtonPrimary: "clerk-auth-submit",
    socialButtonsBlockButton: "clerk-auth-social",
    dividerLine: "clerk-auth-divider-line",
    dividerText: "clerk-auth-divider-text",
    footerActionLink: "clerk-auth-link",
  },
};

function LiveAuth({ signup, patient, termsAcceptedAt }: { signup: boolean; patient: boolean; termsAcceptedAt: string | null }) {
  const { isLoaded, isSignedIn } = useAuth();
  const destination = patient ? "/patient/today" : "/signup/voice";
  if (!isLoaded) {
    return <div className="auth-loading" role="status"><p className="muted">Opening a secure connection…</p><span aria-hidden /><span aria-hidden /><span aria-hidden /></div>;
  }

  if (isSignedIn) {
    const nextStep = signup
      ? patient
        ? "Next, create your own private patient space."
        : "Next, introduce yourself and choose whether to set up your voice."
      : "Your private memory space is waiting for you.";

    return (
      <div className="auth-signed-in">
        <h2>You’re signed in.</h2>
        <p className="muted">{nextStep}</p>
        <Button asChild variant="primary" size="lg"><Link href={signup ? destination : "/family/overview"}>
          {signup ? "Continue setup" : "Open my space"}
          <ArrowRight aria-hidden />
        </Link></Button>
      </div>
    );
  }

  return signup
    ? termsAcceptedAt
      ? <SignUp path={patient ? "/signup/patient" : "/signup"} routing="path" signInUrl="/login" forceRedirectUrl={destination} appearance={appearance} unsafeMetadata={{ termsOfServiceVersion: TERMS_VERSION, termsOfServiceAcceptedAt: termsAcceptedAt }} />
      : <TermsRequired />
    : <SignIn path="/login" routing="path" signUpUrl="/signup" fallbackRedirectUrl="/family/overview" appearance={appearance} />;
}

function DemoAccess() {
  return <section className="auth-setup-notice" aria-labelledby="demo-access-title">
    <h2 id="demo-access-title">Explore the demo</h2>
    <p>Everything inside is made up: fictional conversations, memories, appointments, medication notes, and care costs. Demo changes reset on reload; no live patient records or provider connections are used.</p>
    <div className="auth-demo-actions">
      <Button asChild variant="primary" size="lg"><Link href="/family/overview">Open family demo<ArrowRight aria-hidden /></Link></Button>
      <Button asChild variant="secondary" size="lg"><Link href="/patient/today">Open patient demo<ArrowRight aria-hidden /></Link></Button>
    </div>
  </section>;
}

export function AuthPage({ signup = false, patient = false }: { signup?: boolean; patient?: boolean }) {
  const live = appMode === "live";
  const [termsAcceptedAt, setTermsAcceptedAt] = useState<string | null>(null);
  const introDescription = !signup
    ? "Log in to return to your conversations, people, and memories."
    : patient
      ? "Create your own memory space, and choose who can join your circle."
      : "Create your family account and help keep the moments that matter close.";

  return (
    <AuthShell signup={signup} patient={patient}>
      <div className="auth-intro">
        <h1>{signup ? <>Good memories, <span>together.</span></> : <>Welcome <span>back.</span></>}</h1>
        <p>{introDescription}</p>
      </div>
      {signup && (
        <nav className="auth-account-type" aria-label="Who is this account for?">
          <Link href="/signup" aria-current={!patient ? "page" : undefined}>I’m a family member</Link>
          <Link href="/signup/patient" aria-current={patient ? "page" : undefined}>I’m here for myself</Link>
        </nav>
      )}
      {signup && <div className={styles.acceptance} role="group" aria-labelledby="terms-acceptance-label">
        <label className={styles.acceptanceControl} htmlFor={patient ? "patient-terms-acceptance" : "family-terms-acceptance"}>
          <input id={patient ? "patient-terms-acceptance" : "family-terms-acceptance"} type="checkbox" checked={termsAcceptedAt !== null} onChange={(event) => setTermsAcceptedAt(event.currentTarget.checked ? new Date().toISOString() : null)} />
          <span id="terms-acceptance-label">I have read and agree to Hale’s Terms of Service.</span>
        </label>
        <Link href="/terms" target="_blank" rel="noreferrer">Read the Terms of Service<span className="sr-only"> (opens in a new tab)</span><ArrowUpRight aria-hidden /></Link>
      </div>}
      {!live && signup && termsAcceptedAt === null && <TermsRequired />}
      {!live && (!signup || termsAcceptedAt !== null) && <DemoAccess />}
      {live && <LiveAuth signup={signup} patient={patient} termsAcceptedAt={termsAcceptedAt} />}
      <p className="auth-privacy">
        <ShieldCheck aria-hidden />
        <span>{signup ? "Joining doesn’t grant access to anyone’s memories. Patient-space permission is always required." : "Your memories stay in your circle. Access is always permission-based."}</span>
      </p>
    </AuthShell>
  );
}

function TermsRequired() {
  return <p className="auth-terms-required" role="status">Agree to the Terms of Service above to continue creating your account.</p>;
}
