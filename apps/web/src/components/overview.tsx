"use client";

import { useState } from "react";
import Link from "next/link";
import type { CareRecord } from "@hale/contracts";
import { clockLabel, dateLabel, localDate, shiftDate } from "@hale/contracts/time";
import { ArrowRight, ChevronLeft, ChevronRight, CircleAlert, Mic } from "lucide-react";
import { apiPath, useApiQuery } from "@/lib/api-client";
import { hasSpaceCapability } from "@/lib/ui-permissions";
import { useWorkspace } from "./providers";
import { PageEnter } from "./motion-primitives";
import { ConversationList, EmptyState, MemoryCard, PageIntro, SectionHeading } from "./ui";
import styles from "./overview-dashboard.module.css";

function plural(count: number, one: string, many: string) {
  return `${count === 0 ? "No" : count} ${count === 1 ? one : many}`;
}

export function Overview() {
  const { space, today, mode } = useWorkspace();
  const conversations = space.conversations.filter((conversation) => localDate(conversation.startedAt, space.timezone) === today);
  const memories = space.memories.filter((memory) => memory.localDate === today);
  const people = space.people.filter((person) => person.relationship !== "You · patient" && conversations.some((conversation) => conversation.people.includes(person.id)));
  const recent = [...space.conversations].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 4);
  const pending = conversations.filter((conversation) => conversation.state === "queued" || conversation.state === "processing").length;
  const failed = conversations.filter((conversation) => conversation.state === "failed").length;
  const quote = mode === "demo" ? conversations.find((conversation) => conversation.id === "garden-lunch")?.turns.find((turn) => turn.id === "lunch-3") : undefined;

  return <PageEnter>
    <PageIntro
      title={<>{space.name.split(" ")[0]}’s <span className="heading-light">day</span></>}
      description={<><strong>{dateLabel(today)}.</strong> {plural(conversations.length, "conversation", "conversations")} recorded and {plural(memories.length, "memory", "memories").toLowerCase()} saved today{pending > 0 && `, with ${pending} still being processed`}.</>}
      aside={<Link className="text-link" href={`/family/ask?date=${today}`}>Ask about today<ArrowRight aria-hidden /></Link>}
    />

    {failed > 0 && <div className={styles.attention} role="status"><CircleAlert aria-hidden /><p><strong>{failed} {failed === 1 ? "recording needs" : "recordings need"} review.</strong> Check its processing status in Conversations.</p><Link className="text-link" href="/family/conversations">Review recordings<ArrowRight aria-hidden /></Link></div>}

    <div className={styles.layout}>
      <div className={styles.column}>
        <section className="panel" aria-labelledby="overview-memories-title">
          <SectionHeading id="overview-memories-title" title="Memories today" href={`/family/calendar?date=${today}`} link="View day" />
          {memories.length ? <ul className="memory-list">{memories.slice(0, 4).map((memory) => <li key={memory.id}><MemoryCard memory={memory} /></li>)}</ul>
            : <EmptyState title="No memories saved today" description={conversations.length ? "You can still review each recording and its status." : "Available notes will appear here after a conversation is recorded and processed."}>{!conversations.length && <Link className="text-link" href="/patient/today"><Mic aria-hidden />Open recording view</Link>}</EmptyState>}
        </section>

        <section className="panel" aria-labelledby="overview-conversations-title">
          <SectionHeading id="overview-conversations-title" title="Recent conversations" href="/family/conversations" />
          {recent.length ? <ConversationList conversations={recent} />
            : <EmptyState title="No conversations yet" description="There are no recordings available in this family space."><Link className="text-link" href="/patient/today"><Mic aria-hidden />Open recording view</Link></EmptyState>}
        </section>
      </div>

      <div className={styles.column}>
        <UpcomingAppointments />
        <MiniCalendar />
        <section className="panel" aria-labelledby="overview-voices-title">
          <SectionHeading id="overview-voices-title" title="Familiar voices today" href="/family/people" link="People" />
          {people.length ? <ul className={styles.voices}>{people.map((person) => <li key={person.id}><span aria-hidden className={`avatar avatar-${person.color}`}>{person.initials}</span><span><strong>{person.name}</strong><span>{person.relationship}</span></span></li>)}</ul>
            : <p className="muted">Known speakers will appear after processing and identification.</p>}
        </section>
      </div>
    </div>

    {quote && <figure className={styles.quote}>
      <blockquote>“{quote.text}”</blockquote>
      <figcaption>Margaret, today at 12:15 PM. Synthetic transcript. <Link href="/family/conversations/garden-lunch#lunch-3">Read the conversation</Link></figcaption>
    </figure>}
  </PageEnter>;
}

function UpcomingAppointments() {
  const { space, today, mode, careRecords } = useWorkspace();
  const canRead = hasSpaceCapability(space.capabilities, "appointments:book");
  const { data, error } = useApiQuery<{ items: CareRecord[] }>(apiPath("care/records", { patientId: space.id, type: "appointment" }), mode === "live" && canRead, 60_000);
  if (!canRead) return null;
  const records = mode === "demo" ? careRecords : data?.items;
  const upcoming = records?.filter((record) => record.type === "appointment" && record.scheduledAt !== null && localDate(record.scheduledAt, space.timezone) >= today)
    .sort((a, b) => (a.scheduledAt ?? 0) - (b.scheduledAt ?? 0)).slice(0, 3);
  return <section className="panel" aria-labelledby="overview-upcoming-title">
    <SectionHeading id="overview-upcoming-title" title="Coming up" href="/family/care#appointments" link="Appointments" />
    {error ? <p className="muted" role="status">Appointments couldn’t be loaded. Open Appointments to try again.</p>
      : !upcoming ? <p className="muted" role="status">Loading appointments…</p>
        : upcoming.length ? <ul className={styles.upcoming}>{upcoming.map((record) => <li key={record.id}>
          <strong>{record.title}</strong>
          <span>{dateLabel(localDate(record.scheduledAt!, space.timezone))} at {clockLabel(new Date(record.scheduledAt!).toISOString(), space.timezone)}</span>
          {record.details && <span className="muted">{record.details}</span>}
        </li>)}</ul>
          : <p className="muted">No upcoming appointments are saved.</p>}
  </section>;
}

function MiniCalendar() {
  const { space, today } = useWorkspace();
  const [month, setMonth] = useState(today.slice(0, 7));
  const monthStart = `${month}-01`;
  const monthLabel = dateLabel(monthStart, { weekday: undefined, month: "long", day: undefined, year: "numeric" });
  const leading = (new Date(`${monthStart}T12:00:00Z`).getUTCDay() + 6) % 7;
  const nextMonth = new Date(`${monthStart}T12:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const dayCount = Number(shiftDate(nextMonth.toISOString().slice(0, 10), -1).slice(-2));
  const dates = Array.from({ length: dayCount }, (_, index) => shiftDate(monthStart, index));
  const recordedDays = new Set(space.conversations.map((conversation) => localDate(conversation.startedAt, space.timezone)));

  function changeMonth(offset: number) {
    const instant = new Date(`${monthStart}T12:00:00Z`);
    instant.setUTCMonth(instant.getUTCMonth() + offset);
    setMonth(instant.toISOString().slice(0, 7));
  }

  return <section className="panel calendar-panel" aria-labelledby="overview-calendar-title">
    <div className="section-heading"><h2 id="overview-calendar-title" aria-live="polite">{monthLabel}</h2><div className={styles.monthControls}>
      <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft aria-hidden /></button>
      <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight aria-hidden /></button>
    </div></div>
    <div className={styles.weekdays} aria-hidden="true">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span key={index}>{day}</span>)}</div>
    <div className={styles.calendarGrid} role="group" aria-label={`Days in ${monthLabel}`}>
      {dates.map((date, index) => {
        const recorded = recordedDays.has(date);
        return <Link key={date} href={`/family/calendar?date=${date}`} className={recorded ? styles.recorded : undefined} style={index === 0 ? { gridColumnStart: leading + 1 } : undefined} aria-current={date === today ? "date" : undefined} aria-label={`${dateLabel(date, { year: "numeric" })}${recorded ? ", has recordings" : ""}`}>{Number(date.slice(-2))}</Link>;
      })}
    </div>
    <p className={styles.legend}><i aria-hidden />Has recordings</p>
  </section>;
}
