"use client";

import { useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import type { Citation } from "@hale/contracts";
import { dateLabel, isLocalDate, localDate, shiftDate } from "@hale/contracts/time";
import { apiPath, useApiQuery } from "@/lib/api-client";
import { useWorkspace } from "./providers";
import { PageEnter } from "./motion-primitives";
import { ConversationList, EmptyState, MemoryCard, PageIntro, SectionHeading } from "./ui";
import { Button } from "./ui/button";

export function CalendarView({ patient = false }: { patient?: boolean }) {
  const { space, today, mode } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const rawDate = params.get("date");
  const selected = isLocalDate(rawDate) ? rawDate : today;
  const [month, setMonth] = useState(selected.slice(0, 7));
  const [focused, setFocused] = useState(selected);
  const [observedDate, setObservedDate] = useState(selected);
  // Back/Forward and external date links must restore the visible month as well as the timeline.
  if (observedDate !== selected) {
    setObservedDate(selected);
    setMonth(selected.slice(0, 7));
    setFocused(selected);
  }
  const base = patient ? "/patient" : "/family";
  const path = patient ? "/patient/memories" : "/family/calendar";
  const monthStart = `${month}-01`;
  const firstWeekday = new Date(`${monthStart}T12:00:00Z`).getUTCDay();
  const gridStart = shiftDate(monthStart, -((firstWeekday + 6) % 7));
  const dates = Array.from({ length: 42 }, (_, index) => shiftDate(gridStart, index));
  const conversations = space.conversations.filter((conversation) => localDate(conversation.startedAt, space.timezone) === selected).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const memories = space.memories.filter((memory) => memory.localDate === selected);
  const recordingCounts = new Map<string, number>();
  for (const conversation of space.conversations) {
    const date = localDate(conversation.startedAt, space.timezone);
    recordingCounts.set(date, (recordingCounts.get(date) ?? 0) + 1);
  }
  const summaryPath = apiPath("daily-summary", { patientId: space.id, day: selected });
  const { data: dailySummary } = useApiQuery<{ state: string; summary: string | null; coverage: "complete" | "partial" | null; citations: Citation[] }>(summaryPath, mode === "live", 30_000);

  function select(date: string) { setFocused(date); router.push(`${path}?date=${date}`, { scroll: false }); }
  function changeMonth(offset: number) {
    const instant = new Date(`${monthStart}T12:00:00Z`);
    instant.setUTCMonth(instant.getUTCMonth() + offset);
    const next = instant.toISOString().slice(0, 7);
    setMonth(next); setFocused(`${next}-01`);
  }
  function onGridKey(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const offsets: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -7, ArrowDown: 7 };
    let next: string | undefined;
    if (event.key in offsets) next = shiftDate(date, offsets[event.key]);
    if (event.key === "Home") next = shiftDate(date, -((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7));
    if (event.key === "End") next = shiftDate(date, 6 - ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7));
    if (!next) return;
    event.preventDefault(); setFocused(next);
    if (!dates.includes(next)) setMonth(next.slice(0, 7));
    const focusDate = next;
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-calendar-date="${focusDate}"]`)?.focus());
  }

  return <PageEnter>
    <PageIntro title={patient ? "Memories" : "Calendar"} description={patient ? "Choose a day to see what was saved." : "Choose a day to see its conversations and saved memories."} />
    <div className="calendar-layout">
      <section className="calendar-panel panel" aria-labelledby="calendar-month">
        <div className="calendar-heading"><h2 id="calendar-month" aria-live="polite">{dateLabel(monthStart, { weekday: undefined, month: "long", day: undefined, year: "numeric" })}</h2><div><Button variant="secondary" size="icon" onClick={() => changeMonth(-1)} aria-label="Previous month"><ChevronLeft aria-hidden /></Button><Button variant="secondary" size="icon" onClick={() => changeMonth(1)} aria-label="Next month"><ChevronRight aria-hidden /></Button></div></div>
        <div className="calendar-weekdays" aria-hidden>{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span key={index}>{day}</span>)}</div>
        <div className="calendar-grid" role="group" aria-label="Choose a day. Use arrow keys to move between dates.">
          {dates.map((date) => {
            const count = recordingCounts.get(date) ?? 0;
            return <button key={date} type="button" data-calendar-date={date} data-outside={date.slice(0, 7) !== month || undefined} data-recorded={count > 0 || undefined} tabIndex={date === focused ? 0 : -1} aria-pressed={date === selected} aria-current={date === today ? "date" : undefined} aria-label={`${dateLabel(date, { year: "numeric" })}${count ? `, ${count} ${count === 1 ? "conversation" : "conversations"} recorded` : ", no recordings"}`} onKeyDown={(event) => onGridKey(event, date)} onClick={() => select(date)} onFocus={() => setFocused(date)}>{Number(date.slice(-2))}</button>;
          })}
        </div>
        <div className="calendar-legend"><span><i aria-hidden />Has recordings</span><Button variant="secondary" onClick={() => { setMonth(today.slice(0, 7)); select(today); }}>Go to today</Button></div>
        <p className="small muted">Dates shown in {space.timezone.replaceAll("_", " ")}.{mode === "demo" && " Demo date: October 15, 2026."}</p>
      </section>
      <section key={selected} className="day-timeline" aria-labelledby="selected-day">
        <div className="day-heading"><div><h2 id="selected-day">{selected === today && "Today, "}{dateLabel(selected, { weekday: "long", month: "long", day: "numeric" })}</h2><p className="muted">{conversations.length} {conversations.length === 1 ? "conversation" : "conversations"}, {memories.length} saved {memories.length === 1 ? "memory" : "memories"}</p></div>{!patient && <Button asChild variant="secondary"><Link href={`${base}/ask?date=${selected}`}><Sparkles aria-hidden />Ask about this day</Link></Button>}</div>
        {conversations.length ? <>
          {dailySummary?.summary ? <div className="day-recap panel">
            <h3>Nightly summary</h3>
            <p>{dailySummary.summary}</p>
            <p className="small muted">{dailySummary.coverage === "partial" ? "Partial records. " : ""}Generated from {dailySummary.citations.length} cited transcript turns. Open a citation to review the original words.</p>
            {dailySummary.citations.length > 0 && <div className="citation-list">{dailySummary.citations.slice(0, 4).map((citation) => <Link key={citation.turnId} href={`${base}/conversations/${citation.conversationId}#${citation.turnId}`} className="citation"><span><strong>{citation.label}</strong><span>“{citation.excerpt}”</span></span><ChevronRight aria-hidden /></Link>)}</div>}
          </div> : <p className="info-strip">{memories.length ? "" : "Audio has been uploaded but is not yet processed. A recap will need transcript evidence. "}{dailySummary?.state === "queued" || dailySummary?.state === "processing" ? "The nightly summary is being prepared." : "No nightly summary is available for this date yet."} Available notes describe recorded evidence, not the whole day.</p>}
          {memories.length > 0 && <section aria-labelledby="day-memories"><SectionHeading id="day-memories" title="Saved memories" /><ul className="memory-list panel">{memories.map((memory) => <li key={memory.id}><MemoryCard memory={memory} base={base} /></li>)}</ul></section>}
          <section aria-labelledby="day-conversations"><SectionHeading id="day-conversations" title="Conversations" /><div className="panel"><ConversationList conversations={conversations} base={base} /></div></section>
        </> : <EmptyState title="Nothing recorded on this day." description="That doesn’t mean nothing happened. Choose a day with a dot to explore the memories available.">{selected !== today && <Button variant="secondary" onClick={() => select(today)}>Go to today</Button>}</EmptyState>}
      </section>
    </div>
  </PageEnter>;
}
