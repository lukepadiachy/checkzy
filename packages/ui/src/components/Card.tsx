import type { HTMLAttributes } from "react";
import { cn } from "../cn";

export type CardTone = "default" | "hero" | "callout";

type Props = HTMLAttributes<HTMLDivElement> & {
  tone?: CardTone;
};

const TONE_CLASSES: Record<CardTone, string> = {
  default: "border border-line bg-surface text-text",
  hero: "bg-primary text-on-primary",
  callout: "border border-amber bg-amber-soft text-text",
};

/** Rounded surface from the tokens board: plain card, teal hero card, amber "found something" callout. */
export function Card({ tone = "default", className, ...rest }: Props) {
  return <div className={cn("rounded-card", TONE_CLASSES[tone], className)} {...rest} />;
}
