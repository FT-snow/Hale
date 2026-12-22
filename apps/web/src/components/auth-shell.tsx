import Link from "next/link";
import { AudioLines, Check, Leaf, LockKeyhole } from "lucide-react";
import type { ReactNode } from "react";
import { PageEnter } from "./motion-primitives";

export function AuthShell({ children, signup = false, step = 0, patient = false }: { children: ReactNode; signup?: boolean; step?: number; patient?: boolean }) {
  return <div className="auth-page">
    <a className="skip-link" href="#auth-main">Skip to content</a>
    <aside className="auth-story" aria-label="About Hale">
      <Link href="/" className="wordmark"><Leaf aria-hidden />hale.</Link>
      <div className="auth-story-body">
        <p className="auth-story-line">Some moments deserve to <span>stay with you.</span></p>
        <p>A familiar voice. A shared story. A little reminder of a day well spent. Keep the people and moments that matter within reach.</p>
        <div className="auth-memory" role="img" aria-label="Illustration of a saved conversation, not a real recording">
          <div className="auth-memory-top"><AudioLines aria-hidden /><span>A moment to keep</span><span className="mono">00:24</span></div>
          <div className="auth-wave">{Array.from({ length: 45 }, (_, i) => <i key={i} style={{ height: `${Math.round(8 + Math.abs(Math.sin(i * 1.9) * Math.cos(i * .37)) * 39)}px` }} />)}</div>
          <p>“We should do this more often.”</p>
        </div>
      </div>
      <p className="auth-story-footer"><LockKeyhole aria-hidden />Personal memories. Shared only with permission.</p>
    </aside>
    <div className="auth-content">
      <header className="auth-header"><Link className="wordmark auth-mobile-brand" href="/"><Leaf aria-hidden />hale.</Link><p><span>{signup ? "Have an account?" : "New to Hale?"}</span> <Link href={signup ? "/login" : "/signup"}>{signup ? "Log in" : "Create an account"}</Link></p></header>
      <main id="auth-main" className="auth-main" tabIndex={-1}>
        {signup && <ol className="auth-steps" aria-label="Signup progress">{["Your account", patient ? "Your space" : "Your voice", "You’re ready"].map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined} className={index < step ? "is-done" : index === step ? "is-active" : undefined}>{index < step && <Check aria-hidden />}{label}{index < step && <span className="sr-only"> (done)</span>}</li>)}</ol>}
        <PageEnter>{children}</PageEnter>
      </main>
      <footer className="auth-footer"><p>A personal memory aid. Not a medical service.</p></footer>
    </div>
  </div>;
}
