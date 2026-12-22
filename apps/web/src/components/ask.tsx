"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ArrowUp, ChevronRight } from "lucide-react";
import type { RecallAnswer } from "@hale/contracts";
import { isCareRecordCitation, recallDemo } from "@hale/contracts/recall";
import { dateLabel, durationLabel, isLocalDate, resolveDayQuestion } from "@hale/contracts/time";
import { useWorkspace } from "./providers";
import { PageEnter } from "./motion-primitives";
import { PageIntro } from "./ui";
import { apiPath, useApiQuery } from "@/lib/api-client";
import { AskProviderConsent } from "./ask-provider-consent";
import { Button } from "./ui/button";

interface Exchange { id: string; question: string; answer?: RecallAnswer; day?: string; openRouterConsent: boolean }

export function AskView({ patient = false }: { patient?: boolean }) {
  const params = useSearchParams();
  const rawDate = params.get("date");
  const day = isLocalDate(rawDate) ? rawDate : undefined;
  return <AskThread key={day ?? "all"} patient={patient} day={day} />;
}

function AskThread({ patient, day }: { patient: boolean; day?: string }) {
  const { space, mode, today, careRecords } = useWorkspace();
  const base = patient ? "/patient" : "/family";
  const [question, setQuestion] = useState("");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [openRouterConsent, setOpenRouterConsent] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const suggestions = ["What did I do today?", "What did Grace say about Sunday?", "Who did I speak with yesterday?", "Where did I leave my keys?"];

  function ask(value: string) {
    const text = value.trim();
    if (!text) return;
    if (text.length > 1000) return;
    const useOpenRouter = mode === "live" && openRouterConsent;
    const visibleCareRecords = patient ? careRecords.filter((record) => record.source !== "nessie_demo" || record.sharedWithPatient) : careRecords;
    const answer = mode === "demo" ? recallDemo(space, text, today, day, visibleCareRecords) : undefined;
    setExchanges((current) => [...current.slice(-19), { id: crypto.randomUUID(), question: text, answer, day: resolveDayQuestion(text, today, day), openRouterConsent: useOpenRouter }]);
    setQuestion(""); input.current?.focus();
  }

  useEffect(() => {
    if (!exchanges.length) return;
    const latest = document.getElementById(`exchange-${exchanges[exchanges.length - 1].id}`);
    latest?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
  }, [exchanges]);

  return <PageEnter>
    <div className="ask-page">
      <PageIntro title="Ask Hale" description={<>Searching {day ? <strong>{dateLabel(day)}</strong> : "all available memories"}. {day && <Link className="inline-link" href={`${base}/ask`}>Search every day instead</Link>}</>} />
      <section className="chat-column panel" aria-label="Conversation with Hale">
        {!exchanges.length && <div className="question-suggestions"><h2>You could ask</h2>{suggestions.map((text) => <Button variant="secondary" key={text} onClick={() => ask(text)}>{text}<ArrowRight aria-hidden /></Button>)}</div>}
        <div className="chat-exchanges" aria-live="polite">{exchanges.map((exchange) => <article className="chat-exchange" id={`exchange-${exchange.id}`} key={exchange.id}>
          <div className="user-message"><p className="message-author">You asked</p><p>{exchange.question}</p></div>
          <div className="assistant-message"><p className="message-author">Hale<span>{mode === "live" ? exchange.openRouterConsent ? "OpenRouter free model" : "Local source recall" : "Extractive recall, demo"}{exchange.day ? `, looking at ${dateLabel(exchange.day, { year: "numeric" })}` : /\blast week\b/i.test(exchange.question) ? ", looking across the last seven complete days" : ""}</span></p>
            {mode === "live" ? <LiveAnswer patientId={space.id} exchange={exchange} base={base} /> : exchange.answer && <AnswerBody answer={exchange.answer} base={base} checkLoadedSources />}</div>
        </article>)}</div>
        {mode === "live" && <AskProviderConsent checked={openRouterConsent} onChange={setOpenRouterConsent} />}
        <form className="composer" onSubmit={(event) => { event.preventDefault(); ask(question); }}><label htmlFor="memory-question">Your question</label><textarea id="memory-question" ref={input} value={question} maxLength={1000} rows={2} placeholder="What would you like to remember?" onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); ask(question); } }} /><Button variant="primary" type="submit" disabled={!question.trim()}><ArrowUp aria-hidden />Ask</Button></form>
      </section>
    </div>
  </PageEnter>;
}

function LiveAnswer({ patientId, exchange, base }: { patientId: string; exchange: Exchange; base: string }) {
  const path = apiPath("recall", { patientId, question: exchange.question, day: exchange.day, openRouterConsent: String(exchange.openRouterConsent) });
  const { data: answer, error } = useApiQuery<RecallAnswer>(path);
  if (error) return <p role="alert" className="error-text">Recall is temporarily unavailable. Please try again.</p>;
  return answer ? <AnswerBody answer={answer} base={base} /> : <p role="status">Looking through your recorded words…</p>;
}

function AnswerBody({ answer, base, checkLoadedSources = false }: { answer: RecallAnswer; base: string; checkLoadedSources?: boolean }) {
  const { space, careRecords } = useWorkspace();
  const missing = checkLoadedSources && answer.citations.some((citation) => {
    if (isCareRecordCitation(citation)) return !careRecords.some((record) => record.id === citation.recordId);
    return !space.conversations.some((conversation) => conversation.id === citation.conversationId && conversation.turns.some((turn) => turn.id === citation.turnId));
  });
  return <><p>{missing ? "A source for this answer has been deleted. Ask again to use only the remaining records." : answer.text}</p>{!missing && answer.citations.length > 0 && <div className="citation-list">{answer.citations.map((citation, index) => {
    if (isCareRecordCitation(citation)) {
      const section = citation.recordType === "appointment" ? "appointments" : citation.recordType === "medication" ? "medications" : citation.recordType === "care_cost" ? "costs" : "rides";
      return <Link key={`care-${citation.recordId}-${index}`} href={`${base}/care#${section}`} className="citation"><span><strong>{citation.label}</strong><span>{citation.date ? `${dateLabel(citation.date, { year: "numeric" })} · ` : "Care & Tasks · "}{citation.excerpt}</span></span><ChevronRight aria-hidden /></Link>;
    }
    return <Link key={`${citation.turnId}-${index}`} href={`${base}/conversations/${citation.conversationId}#${citation.turnId}`} className="citation"><span><strong>{citation.label}</strong><span>{durationLabel(citation.timestamp)} · “{citation.excerpt}”</span></span><ChevronRight aria-hidden /></Link>;
  })}</div>}</>;
}
