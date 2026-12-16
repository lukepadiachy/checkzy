import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useSyncReminders } from "../features/subscriptions/queries";
import { useContainer } from "./container-context";

/** Opens a subscription's detail when its reminder is tapped, and reschedules reminders at start-up. Renders nothing. */
export function ReminderIntake() {
  const { reminders } = useContainer();
  const navigate = useNavigate();
  const sync = useSyncReminders();

  useEffect(() => {
    let stop: (() => void) | null = null;
    let active = true;
    void reminders
      .listenForOpens((id) => {
        // The list first, then the detail on top, so back (and the "Subscriptions" button) lands on the list.
        void navigate({ to: "/subscriptions" }).then(() => navigate({ to: "/subscriptions/$id", params: { id } }));
      })
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      });
    return () => {
      active = false;
      stop?.();
    };
  }, [reminders, navigate]);

  // Next charges move on with the calendar: plan reminders again each launch.
  useEffect(sync, [sync]);

  return null;
}
