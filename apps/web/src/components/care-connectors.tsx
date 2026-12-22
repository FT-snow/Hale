"use client";

import { ArrowUpRight } from "lucide-react";
import { Button } from "./ui/button";

export function UberRedirect() {
  return <section className="panel care-action">
    <div><h2>Choose a ride in Uber</h2><p>Hale will open Uber so you can choose a pickup, destination, and ride option.</p></div>
    <Button asChild variant="primary" size="lg"><a href="https://m.uber.com/ul/">Open Uber<ArrowUpRight aria-hidden /></a></Button>
  </section>;
}

export function CalendarConnector({ calendarUrl }: { calendarUrl: string }) {
  return <section className="panel care-action">
    <div><h2>Schedule an appointment</h2><p>Choose a time in your connected scheduling page, then save the appointment in Hale below. A calendar booking is not proof of attendance or a medical appointment.</p></div>
    <Button asChild variant="secondary"><a href={calendarUrl} target="_blank" rel="noopener noreferrer">Open appointment calendar<ArrowUpRight aria-hidden /></a></Button>
  </section>;
}
