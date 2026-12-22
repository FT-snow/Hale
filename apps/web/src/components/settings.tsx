"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { useWorkspace } from "./providers";
import { PageEnter } from "./motion-primitives";
import { PageIntro } from "./ui";
import { SpeakerMatchingConsent } from "./speaker-matching-consent";
import { AppearanceSettings } from "./appearance";
import { Button } from "./ui/button";

export function SettingsView({ patient = false }: { patient?: boolean }) {
  const { mode, space, resetDemo } = useWorkspace();
  const [resetDone, setResetDone] = useState(false);
  return <PageEnter>
    <PageIntro title="Settings" description="How Hale looks, who has access, and what is stored." />
    <div className="settings-stack">
      <AppearanceSettings patient={patient} />
      <SpeakerMatchingConsent patientId={space.id} patient={patient} demo={mode === "demo"} />
      <section className="panel settings-card">
        <h2>Access &amp; privacy</h2>
        <dl className="settings-rows">
          <div><dt>Patient space</dt><dd>{space.name}</dd></div>
          <div><dt>Patient timezone</dt><dd>{space.timezone.replaceAll("_", " ")}</dd></div>
          <div><dt>Permission checks</dt><dd>{mode === "demo" ? "Synthetic demo only" : "Server-side membership and capabilities"}</dd></div>
          <div><dt>Family invitations</dt><dd><Link className="text-link" href={patient ? "/patient/people#family-invitations" : "/family/people#family-invitations"}>Manage in People</Link></dd></div>
        </dl>
        <p>Patient-owned records require an active membership and the appropriate capability. A family account or voice profile does not grant access to a patient space.</p>
      </section>
      <section className="panel settings-card">
        <h2>Storage &amp; external processing</h2>
        <dl className="settings-rows">
          <div><dt>Raw conversation audio</dt><dd>Up to 7 days</dd></div>
          <div><dt>Transcripts &amp; memories</dt><dd>Until you delete them</dd></div>
          <div><dt>Unsent browser audio</dt><dd>Temporary; closing Hale can lose it</dd></div>
        </dl>
        <p>Cloud processing is not end-to-end encrypted. Some features send selected records or audio to external providers. See the service terms for provider and consent details.</p>
        <Link className="text-link" href="/terms">Read the service terms<ArrowRight aria-hidden /></Link>
      </section>
      {!patient && <section className="panel settings-card">
        <h2>Hale on a phone</h2>
        <p>The patient view can be added to a phone’s Home Screen. Open it on that phone, then choose More and Install Hale.</p>
        <Link className="text-link" href="/patient/today">Open patient view<ArrowRight aria-hidden /></Link>
      </section>}
      {resetDemo && <section className="panel settings-card">
        <h2>Demo data</h2>
        <p>Put the fictional conversations and records back to how they started.</p>
        <Button variant="secondary" onClick={() => { resetDemo(); setResetDone(true); }}><RotateCcw aria-hidden />Reset demo</Button>
        <p role="status" className="handoff-status">{resetDone && "The demo has been reset."}</p>
      </section>}
    </div>
  </PageEnter>;
}
