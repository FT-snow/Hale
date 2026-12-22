"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight, Leaf } from "lucide-react";
import type { Conversation, Memory } from "@hale/contracts";
import { memoryLabels } from "@hale/contracts";
import { clockLabel, dateLabel, localDate } from "@hale/contracts/time";
import { useWorkspace } from "./providers";
import type { ReactNode } from "react";
import { Badge } from "./ui/badge";

export function PageIntro({ title, description, aside, className }: { title: ReactNode; description?: ReactNode; aside?: ReactNode; className?: string }) {
  return <header className={`page-intro${className ? ` ${className}` : ""}`}><div><h1>{title}</h1>{description && <p className="intro-description">{description}</p>}</div>{aside && <div className="intro-aside">{aside}</div>}</header>;
}

export function SectionHeading({ title, id, href, link }: { title: ReactNode; id?: string; href?: string; link?: string }) {
  return <div className="section-heading"><h2 id={id}>{title}</h2>{href && <Link href={href} className="text-link">{link ?? "View all"}<ArrowRight aria-hidden /></Link>}</div>;
}

export function StatusPill({ state }: { state: Conversation["state"] }) {
  const label = { ready: "Ready", queued: "Waiting to be processed", processing: "Being processed", failed: "Couldn’t be processed" }[state];
  return <Badge variant={state === "failed" ? "danger" : state === "ready" ? "success" : "neutral"} className="status-pill"><span aria-hidden className={state === "ready" ? "status-dot" : "status-ring"} />{label}</Badge>;
}

export function PeopleStack({ ids, names = false }: { ids: string[]; names?: boolean }) {
  const { space } = useWorkspace();
  const people = space.people.filter((person) => ids.includes(person.id));
  return <span className="people-stack"><span className="avatar-stack">{people.map((person) => <span key={person.id} title={person.name} className={`avatar avatar-${person.color}`}><span aria-hidden>{person.initials}</span>{!names && <span className="sr-only">{person.name}</span>}</span>)}</span>{names && <span>{people.map((person) => person.name.split(" ")[0]).join(" & ") || "Not yet identified"}</span>}</span>;
}

export function ConversationList({ conversations, base = "/family" }: { conversations: Conversation[]; base?: string }) {
  const { space, today } = useWorkspace();
  if (!conversations.length) return <EmptyState title="No conversations here yet." description="There are no recordings here yet. That doesn’t mean nothing happened." />;
  return <ul className="conversation-list">
    {conversations.map((conversation) => {
      const day = localDate(conversation.startedAt, space.timezone);
      return <li key={conversation.id}><Link className="conversation-row" href={`${base}/conversations/${conversation.id}`}>
        <span className="conversation-when"><strong>{day === today ? "Today" : dateLabel(day, { weekday: "short", month: "short", day: "numeric" })}</strong><span className="nowrap">{clockLabel(conversation.startedAt, space.timezone)}</span><span className="nowrap">{Math.max(1, Math.round(conversation.duration / 60))} min</span></span>
        <span className="conversation-description"><strong>{conversation.title}</strong><span>{conversation.summary}</span>{conversation.state !== "ready" && <StatusPill state={conversation.state} />}</span>
        <PeopleStack ids={conversation.people} />
        <ChevronRight className="row-chevron" aria-hidden />
      </Link></li>;
    })}
  </ul>;
}

const patientMemoryLabels: Record<Memory["kind"], string> = {
  ...memoryLabels,
  reported_activity: "Something you did",
  plan: "A plan",
  personal_fact: "About you",
};

export function MemoryCard({ memory, base = "/family" }: { memory: Memory; base?: string }) {
  const { space } = useWorkspace();
  const conversation = space.conversations.find((item) => item.id === memory.conversationId);
  if (!conversation) return null;
  const labels = base === "/patient" ? patientMemoryLabels : memoryLabels;
  return <Link className="memory-card" href={`${base}/conversations/${memory.conversationId}#${memory.turnIds[0]}`}>
    <span className="memory-card-copy"><strong>{memory.title}</strong><span>{memory.text}</span>
      <span className="memory-card-meta">{labels[memory.kind]}{memory.kind === "plan" && ", not a confirmed event"}. <span className="nowrap">Heard at {clockLabel(conversation.startedAt, space.timezone)}</span></span></span>
    <ChevronRight className="row-chevron" aria-hidden />
  </Link>;
}

export function EmptyState({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <div className="empty-state"><Leaf aria-hidden /><h3>{title}</h3><p>{description}</p>{children}</div>;
}

export function PrivacyNote({ children }: { children: ReactNode }) {
  return <p className="notice">{children}</p>;
}
