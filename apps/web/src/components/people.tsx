"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useWorkspace } from "./providers";
import { PageEnter } from "./motion-primitives";
import { FamilyInvitations } from "./family-invitations";
import { PageIntro, PrivacyNote } from "./ui";
import { hasSpaceCapability } from "@/lib/ui-permissions";

export function PeopleView({ patient = false }: { patient?: boolean }) {
  const { space, mode } = useWorkspace();
  const canInvite = hasSpaceCapability(space.capabilities, "sharing:manage");
  return <PageEnter>
    <PageIntro title="People" description={patient ? "The people in your saved conversations." : `The people in ${space.name.split(" ")[0]}’s saved conversations.`} />
    <ul className="people-grid">{space.people.map((person) => {
      const count = space.conversations.filter((conversation) => conversation.people.includes(person.id)).length;
      const isPatient = person.relationship === "You · patient";
      return <li className="person-card panel" key={person.id}>
        <span aria-hidden className={`avatar avatar-large avatar-${person.color}`}>{person.initials}</span>
        <div><h2>{person.name}</h2><p>{isPatient ? patient ? "You" : "Patient" : person.relationship}</p>
          <p className="muted">{count} {count === 1 ? "conversation" : "conversations"}</p>
          <p className="muted">{mode === "demo" ? "Demo profile, no real voiceprint" : person.enrollment === "enrolled" ? "Voice matching enabled here" : person.enrollment === "revoked" ? "Voice matching withdrawn" : "Matching off in this space"}</p></div>
      </li>;
    })}</ul>
    <FamilyInvitations patientId={space.id} enabled={canInvite} demo={mode === "demo"} />
    <section className="people-explainer" aria-label="About people and voices">
      <div><h2>A person is more than a voice match</h2><p>Profiles help organize memories. They don’t grant account access, establish recording consent, or prove someone was physically present.</p></div>
      <div><h2>Consent comes first, every time</h2><p>An accepted family invitation links an account’s profile to its person card. Each person separately opts in to matching for this patient space; manage profiles and review recognition readiness in Settings.</p><Link className="text-link" href="/signup/voice">{mode === "demo" ? "Try voice setup" : "Manage my voice profile"}<ArrowRight aria-hidden /></Link></div>
    </section>
    <PrivacyNote>Uncertain speakers stay unnamed. No one is identified solely because their name is mentioned.</PrivacyNote>
  </PageEnter>;
}
