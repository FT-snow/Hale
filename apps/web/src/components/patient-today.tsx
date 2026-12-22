"use client";

import { CalendarDays, HeartHandshake, MessageCircle } from "lucide-react";
import { localDate } from "@hale/contracts/time";
import { useWorkspace } from "./providers";
import { RecorderCard } from "./recorder";
import { ConversationList, EmptyState, MemoryCard, SectionHeading } from "./ui";
import { PatientTileLink } from "./patient-ui";
import { PageEnter } from "./motion-primitives";

export function PatientToday() {
  const { space, today } = useWorkspace();
  const memories = space.memories.filter((memory) => memory.localDate === today);
  const conversations = space.conversations.filter((conversation) => localDate(conversation.startedAt, space.timezone) === today);

  return <PageEnter>
    <header className="patient-greeting">
      <h1>Good to see you, <span className="heading-light">{space.name.split(" ")[0]}.</span></h1>
    </header>

    <RecorderCard />

    <nav className="patient-tiles" aria-label="Quick actions">
      <PatientTileLink href="/patient/ask" icon={<MessageCircle />} title="Ask Hale a question" description="About your conversations and care" />
      <PatientTileLink href="/patient/care" icon={<HeartHandshake />} title="Care & Tasks" description="Appointments, medication records, rides" />
    </nav>

    <section className="patient-section" aria-labelledby="patient-memories-heading">
      <SectionHeading id="patient-memories-heading" title="From today" />
      {memories.length ? <>
        <ul className="memory-list panel">{memories.slice(0, 3).map((memory) => <li key={memory.id}><MemoryCard memory={memory} base="/patient" /></li>)}</ul>
        {memories.length > 3 && <PatientTileLink href={`/patient/memories?date=${today}`} icon={<CalendarDays />} title={`See all ${memories.length} memories`} />}
      </> : <EmptyState title="Nothing saved yet today." description="Your memories will appear when a recording is processed. An empty page doesn’t mean nothing happened." />}
    </section>

    <section id="recent-conversations" className="patient-section" aria-labelledby="patient-conversations-heading">
      <SectionHeading id="patient-conversations-heading" title="Today’s conversations" />
      {conversations.length ? <div className="panel"><ConversationList conversations={conversations} base="/patient" /></div> : <ConversationList conversations={conversations} base="/patient" />}
    </section>
  </PageEnter>;
}
