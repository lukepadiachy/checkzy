import type { ButtonHTMLAttributes } from "react";
import { cn } from "../cn";

export type ButtonVariant = "primary" | "highlight" | "secondary" | "tonal" | "text" | "destructive";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  /** Full width is the default (tokens board); false for inline buttons such as "Change". */
  fullWidth?: boolean;
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary",
  highlight: "bg-amber text-on-amber",
  secondary: "border border-line bg-surface text-text",
  tonal: "bg-primary-soft text-primary",
  text: "bg-transparent text-primary",
  destructive: "bg-danger text-on-danger",
};

const BASE_CLASSES =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 py-2 " +
  "text-center text-heading font-bold transition-opacity " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary " +
  "active:opacity-85 disabled:cursor-not-allowed disabled:opacity-50";

/** 48 dp minimum height, as on the tokens board. Grows when the text wraps. */
export function Button({ variant = "primary", fullWidth = true, className, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      className={cn(BASE_CLASSES, VARIANT_CLASSES[variant], fullWidth ? "w-full" : "w-auto shrink-0", className)}
      {...rest}
    />
  );
}
