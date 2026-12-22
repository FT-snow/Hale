"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Play, RotateCcw, Trash2 } from "lucide-react";
import type { Conversation, Memory, TranscriptTurn } from "@hale/contracts";
import { clockLabel, dateLabel, durationLabel, localDate } from "@hale/contracts/time";
import { useWorkspace } from "./providers";
import { PageEnter } from "./motion-primitives";
import { apiPath, apiRequest, useApiQuery } from "@/lib/api-client";
import { EmptyState, MemoryCard, PageIntro, PeopleStack, PrivacyNote, StatusPill } from "./ui";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Skeleton } from "./ui-primitives";
import { hasSpaceCapability } from "@/lib/ui-permissions";
import { Button } from "./ui/button";

export function ConversationDetail({ id, patient = false }: { id: string; patient?: boolean }) {
  const { space, mode } = useWorkspace();
  if (mode === "live") return <LiveDetail id={id} patient={patient} />;
  const conversation = space.conversations.find((item) => item.id === id);
  if (!conversation) return <Unavailable patient={patient} />;
  return <DetailView conversation={conversation} turns={conversation.turns} audioUrl={null} patient={patient} />;
}

function Unavailable({ patient }: { patient: boolean }) {
  return <div className="detail-unavailable"><EmptyState title="This conversation isn’t available." description="It may have been deleted, or you may not have access to it."><Link className="text-link" href={patient ? "/patient/memories" : "/family/conversations"}>{patient ? "Return to your memories" : "Return to all conversations"}</Link></EmptyState></div>;
}

type ProcessingStatus = {
  state: string;
  stage: string;
  attempts: number;
  error: string | null;
  audioAvailable: boolean;
  retryAvailable: boolean;
  workerOnline: boolean;
  workerLastSeen: number | null;
  transcriptionOnly: boolean;
  localGpu: boolean;
  speakerIdentificationAvailable: boolean;
  consentedVoiceProfiles: number;
};

const PROCESSING_ERROR_LABELS: Record<string, string> = {
  openrouter_not_configured: "The transcription provider is not configured on the worker.",
  openrouter_http_401: "The transcription provider rejected its API key.",
  openrouter_http_429: "The transcription provider is busy or rate-limited.",
  pyannote_not_configured: "Speaker processing is not configured on the worker.",
  pyannote_job_failed: "Speaker processing did not complete. You can retry or switch to transcript-only mode.",
  backboard_not_configured: "Memory extraction is not configured on the worker.",
  local_gpu_runtime_unavailable: "The local GPU transcription runtime is missing or CUDA libraries could not load.",
  local_gpu_transcription_failed: "The local GPU model could not transcribe this audio.",
  local_gpu_invalid_transcript: "The local GPU model returned an invalid transcript.",
  local_gpu_timeout: "Local GPU transcription took too long and can be retried.",
  audio_unavailable: "This recording’s audio is no longer available to process.",
  recording_consent_update_required: "Review the updated recording consent before recording again.",
  processing_unavailable: "A processing provider did not complete this recording.",
};

function LiveDetail({ id, patient }: { id: string; patient: boolean }) {
  const { space } = useWorkspace();
  const { data: detail, error } = useApiQuery<{ patientId: string; conversation: Conversation; memories: Memory[]; turns: TranscriptTurn[]; audioUrl: string | null }>(`conversations/${id}`, true, 5_000);
  if (error) return <Unavailable patient={patient} />;
  if (!detail) return <Skeleton label="Loading the conversation…" />;
  if (detail.patientId !== space.id) return <EmptyState title="This conversation belongs to a different patient space." description="Select the matching patient space to review its conversation." />;
  return <DetailView conversation={detail.conversation} turns={detail.turns} audioUrl={detail.audioUrl} savedMemories={detail.memories} patient={patient} />;
}

function DetailView({ conversation, turns, audioUrl, patient, savedMemories }: { conversation: Conversation; turns: TranscriptTurn[]; audioUrl: string | null; patient: boolean; savedMemories?: Memory[] }) {
  const { space, mode, deleteConversation } = useWorkspace();
  const router = useRouter();
  const audio = useRef<HTMLAudioElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryMessage, setRetryMessage] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [cited, setCited] = useState("");
  const base = patient ? "/patient" : "/family";
  const memories = savedMemories ?? space.memories.filter((memory) => memory.conversationId === conversation.id);
  const statusPath = apiPath("processing-status", { patientId: space.id, conversationId: conversation.id });
  const { data: processing } = useApiQuery<ProcessingStatus>(statusPath, mode === "live", 5_000);

  // :target is not updated by client-side navigation, so follow the citation here.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      setCited(id);
      document.getElementById(id)?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [conversation.id]);

  async function retryProcessing() {
    setRetrying(true); setError(""); setRetryMessage("");
    try {
      await apiRequest(`conversations/${conversation.id}/retry-processing`, { method: "POST" });
      setRetryMessage("Recording queued again. This page will update as processing runs.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The recording could not be queued again.");
    } finally { setRetrying(false); }
  }

  const processingStage = processing?.stage === "transcribe" ? "Transcribing audio"
    : processing?.stage === "diarize" ? "Separating speakers"
      : processing?.stage === "merge" ? "Building timestamped transcript"
        : processing?.stage === "extract" ? "Saving source-linked memories" : "Processing recording";
  const processingPending = conversation.state === "queued" || conversation.state === "processing"
    || processing?.state === "queued" || processing?.state === "processing";
  const processingFailed = conversation.state === "failed" || processing?.state === "failed";
  const processingMessage = !processing?.workerOnline
    ? "No audio worker has checked in recently. Recordings stay queued until it is running again."
    : processing.transcriptionOnly
      ? "Transcript-only mode is on. This recording will not be diarized or matched to voice profiles."
      : !processing.speakerIdentificationAvailable
        ? `${processingStage}. The worker cannot reach pyannote for speaker identification; check its API key and public APP_ORIGIN.`
        : processing.consentedVoiceProfiles === 0
          ? `${processingStage}. No enrolled profiles have matching consent in this patient space, so speakers will stay unidentified.`
          : `${processingStage}. Pyannote will compare this recording against ${processing.consentedVoiceProfiles} consented voice ${processing.consentedVoiceProfiles === 1 ? "profile" : "profiles"}; uncertain matches stay unnamed.`;
  const deleteButton = hasSpaceCapability(space.capabilities, "evidence:delete") && <Button variant="secondary" onClick={() => setDeleteOpen(true)}><Trash2 aria-hidden />Delete conversation</Button>;
  return <PageEnter>
    {!patient && <Link className="back-link" href="/family/conversations"><ArrowLeft aria-hidden />All conversations</Link>}
    <PageIntro className="detail-heading" title={conversation.title} description={<>{dateLabel(localDate(conversation.startedAt, space.timezone))} at {clockLabel(conversation.startedAt, space.timezone)}, {Math.max(1, Math.round(conversation.duration / 60))} minutes{conversation.synthetic && ". Synthetic transcript"}.</>} aside={!patient && deleteButton} />
    {conversation.state !== "ready" && <StatusPill state={conversation.state} />}
    <div className="transcript-layout">
      <aside className="transcript-aside" aria-label="About this conversation">
        <section className="panel"><h2>In short</h2><p>{conversation.summary}</p><PeopleStack ids={conversation.people} names /><p className="small muted">Unknown speakers stay unnamed. A spoken name alone doesn’t identify a voice.</p></section>
        <section className="panel"><h2>Saved memories</h2>{memories.length ? <ul className="memory-list">{memories.map((memory) => <li key={memory.id}><MemoryCard memory={memory} base={base} /></li>)}</ul> : <p className="muted">Sourced memories will appear after processing.</p>}</section>
      </aside>
      <section className="transcript-main panel" aria-labelledby="transcript-title">
        <h2 id="transcript-title">What was said</h2>
        <div className="audio-player"><p className="muted">{audioUrl ? "Select a time to play from that moment." : conversation.synthetic ? "No audio is attached to this synthetic example." : conversation.state === "queued" ? "Uploaded audio is waiting to be processed." : "Audio may be expired, deleted, or unavailable."}</p>{audioUrl && <audio ref={audio} controls preload="metadata" src={audioUrl} aria-label="Original recording">Your browser does not support audio playback.</audio>}</div>
        {mode === "live" && processingPending && <div className="info-strip" role="status"><p>{processingMessage}{processing?.localGpu && !processing.transcriptionOnly ? " Transcription is running locally; the consented audio is sent to pyannote for speaker matching." : ""}</p></div>}
        {mode === "live" && processingFailed && <div className="info-strip" role="status"><div><p>{processing?.error === "processing_unavailable" && processing.stage === "extract" ? "The transcript is available, but source-linked memory extraction did not finish. You can retry it." : processing?.error ? PROCESSING_ERROR_LABELS[processing.error] ?? "Audio processing did not complete." : "Audio processing did not complete."}{processing && !processing.workerOnline ? " No worker is currently connected." : ""}</p>{processing?.retryAvailable && <Button variant="secondary" pending={retrying} onClick={() => void retryProcessing()}>{retrying ? "Queueing…" : <><RotateCcw aria-hidden />Retry processing</>}</Button>}</div></div>}
        {retryMessage && <p className="handoff-status" role="status">{retryMessage}</p>}
        {error && <p className="error-text" role="alert">{error}</p>}
        {turns.length ? <ol className="transcript-turns">{turns.map((turn) => <li key={turn.id} id={turn.id} className="transcript-turn" data-cited={turn.id === cited || undefined}>
          <p className="turn-speaker"><strong>{turn.speaker}</strong>{turn.uncertain && <span>, attribution uncertain</span>}</p>
          {audioUrl ? <Button variant="ghost" className="turn-timestamp" aria-label={`Play ${turn.speaker} at ${durationLabel(turn.start)}`} onClick={() => { if (audio.current) { audio.current.currentTime = turn.start; void audio.current.play().catch(() => setError("Playback could not start. Use the recording controls to try again.")); } }}><Play aria-hidden />{durationLabel(turn.start)}</Button> : <span className="turn-timestamp">{durationLabel(turn.start)}</span>}
          <p className="turn-text">{turn.text}</p>
        </li>)}</ol> : <EmptyState title={conversation.state === "queued" ? "The words are on their way." : "No transcript available yet."} description="No text or speaker identity is invented while processing is incomplete." />}
        {turns.length > 0 && <p className="small muted">End of available transcript.</p>}
      </section>
    </div>
    <PrivacyNote>{mode === "demo" ? "This is a fictional example, not a real patient recording." : "Raw audio is retained for up to 7 days. Text remains until you delete it."} Review the transcript and saved memories to see the source behind each detail.</PrivacyNote>
    {patient && deleteButton && <div className="patient-delete">{deleteButton}</div>}
     <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent aria-labelledby="delete-conversation-title" aria-describedby="delete-conversation-description">
         <DialogHeader><DialogTitle id="delete-conversation-title">Delete this conversation?</DialogTitle><DialogDescription id="delete-conversation-description">This removes its audio, transcript, and extracted memories from this space. It does not cancel a ride or appointment, or change a medication record.</DialogDescription></DialogHeader>
         {mode === "demo" && <p className="small muted">Demo changes last until you reload or reset the demo.</p>}
         <DialogFooter><Button variant="secondary" disabled={busy} onClick={() => setDeleteOpen(false)}>Keep conversation</Button><Button variant="destructive" pending={busy} onClick={async () => { setBusy(true); try { await deleteConversation(conversation.id); setDeleteOpen(false); router.push(patient ? "/patient/memories" : "/family/conversations"); } catch { setError("Deletion failed. Your conversation is still available. Please try again."); setDeleteOpen(false); } finally { setBusy(false); } }}>{busy ? "Deleting…" : "Delete conversation"}</Button></DialogFooter>
       </DialogContent>
     </Dialog>
  </PageEnter>;
}
