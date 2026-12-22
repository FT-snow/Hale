"use client";

import { ChevronDown } from "lucide-react";
import type { PatientInfo } from "@/lib/api";

export function PatientSwitcher({ patient, patients, onSelect }: { patient: Pick<PatientInfo, "id" | "name">; patients: PatientInfo[]; onSelect: (id: string) => void }) {
  if (patients.length <= 1) return <p className="patient-selector"><span className="sr-only">Patient space: </span>{patient.name.split(" ")[0]}<span className="patient-surname">{patient.name.slice(patient.name.split(" ")[0].length)}</span></p>;
  return <div className="patient-selector patient-select-control">
    <select aria-label="Switch patient space" value={patient.id} onChange={(event) => onSelect(event.target.value)}>{patients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><ChevronDown aria-hidden />
  </div>;
}
