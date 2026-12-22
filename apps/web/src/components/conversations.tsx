"use client";

import { useDeferredValue, useRef, useState } from "react";
import { Download, Search, X } from "lucide-react";
import type { Conversation } from "@hale/contracts";
import { dateLabel, localDate, shiftDate } from "@hale/contracts/time";
import { useWorkspace } from "./providers";
import { PageEnter } from "./motion-primitives";
import { ConversationList, EmptyState, PageIntro } from "./ui";
import { Skeleton } from "./ui-primitives";
import { apiPath, useApiQuery } from "@/lib/api-client";
import { Button } from "./ui/button";
import { SwitchField } from "./ui/switch";

export function ConversationsView() {
  const { space, today, mode } = useWorkspace();
  const focusedFromLink = useRef(false);
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState("");
  const [range, setRange] = useState("all");
  const [downloading, setDownloading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [summaryConsent, setSummaryConsent] = useState(false);
  const fromDay = shiftDate(today, -6);
  const filtered = [...space.conversations].filter((conversation) =>
    (!person || conversation.people.includes(person)) &&
    (range !== "today" || localDate(conversation.startedAt, space.timezone) === today) &&
    (!query || `${conversation.title} ${conversation.summary} ${conversation.turns.map((turn) => turn.text).join(" ")}`.toLowerCase().includes(query.toLowerCase())),
  ).sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  async function downloadWeeklySummary() {
    setDownloading(true);
    setReportError("");
    try {
      const response = await fetch("/api/backend/weekly-summary.pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: space.id, fromDay, throughDay: today, consent: summaryConsent }),
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!response.ok) {
        let message = "The weekly conversation summary could not be prepared. Try again.";
        try { const body = await response.json() as { error?: unknown }; if (typeof body.error === "string") message = body.error; } catch { /* Use the generic message. */ }
        throw new Error(message);
      }
      if (!response.headers.get("content-type")?.includes("application/pdf")) throw new Error("The weekly summary file is unavailable. Try again.");
      const pdf = await response.blob();
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = `hale-weekly-summary-${fromDay}-to-${today}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setReportError("The weekly conversation summary could not be prepared. Try again.");
    } finally {
      setDownloading(false);
    }
  }

  const filtering = Boolean(query || person || range !== "all");
  const clearFilters = () => { setQuery(""); setPerson(""); setRange("all"); };

  return <PageEnter>
    <PageIntro title="Conversations" description="Search what was said, or open a conversation to read it in full." />
    <div className="filter-bar" role="search">
      <label className="search-input"><Search aria-hidden /><input id="conversation-search" ref={(element) => { if (element && !focusedFromLink.current && window.location.hash === "#conversation-search") { focusedFromLink.current = true; element.focus(); } }} type="search" aria-label="Search conversations" placeholder="Search conversations" maxLength={200} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <select aria-label="Filter by person" value={person} onChange={(event) => setPerson(event.target.value)}><option value="">All people</option>{space.people.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <select aria-label="Filter date range" value={range} onChange={(event) => setRange(event.target.value)}><option value="all">All dates</option><option value="today">Today</option></select>
      {filtering && <Button variant="ghost" onClick={clearFilters}><X aria-hidden />Clear</Button>}
    </div>
    {mode === "live" ? <LiveResults patientId={space.id} text={query} day={range === "today" ? today : undefined} personId={person || undefined} filtering={filtering} /> : <Results conversations={filtered} filtering={filtering} />}
    <section className="panel weekly-summary" aria-labelledby="weekly-summary-title">
      <div><h2 id="weekly-summary-title">Weekly conversation summary</h2><p>{dateLabel(fromDay, { weekday: undefined, month: "short", day: "numeric" })} to {dateLabel(today, { weekday: undefined, month: "short", day: "numeric", year: "numeric" })}. Includes transcript excerpts and saved highlights.</p></div>
      {mode === "live" && <SwitchField id="weekly-online-summary" checked={summaryConsent} onCheckedChange={setSummaryConsent} label="Use an online summary" description="Available transcripts and saved highlights will be shared to prepare this PDF. Turn this on to download." />}
      {mode === "demo"
        ? <Button asChild variant="secondary"><a href="/demo-weekly-summary.pdf" download="hale-weekly-summary-demo.pdf"><Download aria-hidden />Download PDF</a></Button>
        : <Button type="button" variant="secondary" pending={downloading} disabled={downloading || !summaryConsent} onClick={() => void downloadWeeklySummary()}>{!downloading && <Download aria-hidden />}{downloading ? "Preparing PDF…" : "Download PDF"}</Button>}
      {reportError && <p className="error-text" role="alert">{reportError}</p>}
    </section>
  </PageEnter>;
}

function Results({ conversations, filtering, limited = false }: { conversations: Conversation[]; filtering: boolean; limited?: boolean }) {
  return <section className="panel" aria-label="Conversations">
    <p className="results-label" role="status">{conversations.length} {conversations.length === 1 ? "conversation" : "conversations"}{limited && ", limited results"}</p>
    {!conversations.length && filtering ? <EmptyState title="No conversations match." description="Try a different word, person, or date." /> : <ConversationList conversations={conversations} />}
  </section>;
}

function LiveResults({ patientId, text, day, personId, filtering }: { patientId: string; text: string; day?: string; personId?: string; filtering: boolean }) {
  const term = useDeferredValue(text.trim());
  const path = apiPath("search", { patientId, text: term, day, personId });
  const { data: result, error } = useApiQuery<{ conversations: Conversation[]; limited: boolean }>(path);
  if (error) return <p role="alert" className="panel error-text">Search is temporarily unavailable. Check your connection and try again.</p>;
  if (!result) return <div className="panel"><Skeleton label="Searching your conversations…" /></div>;
  return <div aria-busy={term !== text.trim()}><Results conversations={result.conversations} filtering={filtering} limited={result.limited} /></div>;
}
