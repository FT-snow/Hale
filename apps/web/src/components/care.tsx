"use client";

import { useEffect, useState } from "react";
import { Banknote, CalendarDays, CarFront, Info, Pill } from "lucide-react";
import { apiPath, useApiQuery } from "@/lib/api-client";
import { useWorkspace } from "./providers";
import { PageEnter } from "./motion-primitives";
import { PageIntro } from "./ui";
import { CareReminderControl } from "./care-reminder-control";
import { NessieCareCosts } from "./nessie-care-costs";
import { CareRecordsPanel } from "./care-records";
import { CalendarConnector, UberRedirect } from "./care-connectors";
import { MedicationPdfImport } from "./medication-pdf-import";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

type MedicationReport = "taken" | "skipped" | "unknown";

export function CareView({ patient = false }: { patient?: boolean }) {
  const { mode, space } = useWorkspace();
  const integrationPath = apiPath("care/integrations", { patientId: space.id });
  const { data: integrations } = useApiQuery<{ calendarUrl: string | null }>(integrationPath, mode === "live" && !patient, 30_000);
  const [tab, setTab] = useState(patient ? "rides" : "appointments");
  const [report, setReport] = useState<MedicationReport>();
  const [pending, setPending] = useState<MedicationReport>();
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  useEffect(() => {
    const syncSection = () => {
      const requested = window.location.hash.slice(1);
      const availableSections = patient ? ["rides", "appointments", "medications", "costs"] : ["appointments", "medications", "costs"];
      if (availableSections.includes(requested)) {
        window.requestAnimationFrame(() => setTab(requested));
      }
    };
    syncSection();
    window.addEventListener("hashchange", syncSection);
    return () => window.removeEventListener("hashchange", syncSection);
  }, [patient]);
  const sections = [
    ...(patient ? [{ id: "rides", label: "Rides", icon: CarFront }] : []),
    { id: "appointments", label: "Appointments", icon: CalendarDays },
    { id: "medications", label: "Medication records", icon: Pill },
    { id: "costs", label: "Care costs", icon: Banknote },
  ];

  return <PageEnter>
    <PageIntro title="Care & Tasks" description={patient ? "Rides, appointments, and records, together in one place." : "Appointments, medication records, and care costs."} />
    <Tabs value={tab} onValueChange={(value) => { if (value) setTab(value); }} className="care-layout">
      <TabsList className="care-tabs" aria-label="Care sections">{sections.map(({ id, label, icon: Icon }) => <TabsTrigger key={id} value={id}><Icon aria-hidden />{label}</TabsTrigger>)}</TabsList>
        {patient && <TabsContent value="rides"><UberRedirect /><CareRecordsPanel type="ride" /></TabsContent>}

        <TabsContent value="appointments">
          <CareReminderControl patient={patient} />
          {!patient && integrations?.calendarUrl && <CalendarConnector calendarUrl={integrations.calendarUrl} />}
          <CareRecordsPanel type="appointment" />
        </TabsContent>

        <TabsContent value="medications">
          <CareReminderControl patient={patient} />
          {mode === "demo" ? <>
            <section className="panel medication-example">
              <h2>Example medication A</h2><p>Example recorded instruction: 1 tablet in the morning, at 08:00.</p>
              <p className="muted">Fictional, unverified source. Demo only.</p>
              <p className="medication-report" role="status">{report ? `Demo self-report: ${report === "taken" ? "You reported taking this dose" : report === "skipped" ? "You reported skipping this dose" : "You reported not remembering"}.` : "No self-report recorded. This does not tell us whether a dose was taken."}</p>
              <p id="report-label"><strong>Record a fictional self-report</strong></p>
              <div className="button-group" role="group" aria-labelledby="report-label">{(["taken", "skipped", "unknown"] as const).map((status) => <Button variant="secondary" key={status} onClick={() => { setPending(status); setReportDialogOpen(true); }}>{status === "taken" ? "I took it" : status === "skipped" ? "I skipped it" : "I don’t remember"}</Button>)}</div>
            </section>
            <CareRecordsPanel type="medication" />
            <MedicationPdfImport />
          </> : <>{!patient && <div className="info-strip"><Info aria-hidden /><p>No medication or dose is inferred from conversations. Add only information from a source you trust; Hale does not validate prescriptions or provide dosing advice.</p></div>}<CareRecordsPanel type="medication" /><MedicationPdfImport /></>}
        </TabsContent>

        <TabsContent value="costs"><NessieCareCosts patient={patient} /><CareRecordsPanel type="care_cost" /></TabsContent>
    </Tabs>
    <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
      <DialogContent aria-labelledby="medication-report-title" aria-describedby="medication-report-description">
        <DialogHeader><DialogTitle id="medication-report-title">{pending === "taken" ? "Record that you took it?" : pending === "skipped" ? "Record that you skipped it?" : "Record that you don’t remember?"}</DialogTitle><DialogDescription id="medication-report-description">Demo self-report, no external action. Example medication A, fictional morning dose. This records your statement, not verified ingestion. It does not change a prescription.</DialogDescription></DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setReportDialogOpen(false)}>Go back</Button>
          <Button variant="primary" onClick={() => { if (mode === "demo") setReport(pending); setReportDialogOpen(false); }}>Confirm demo self-report</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </PageEnter>;
}
