import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "highlight" | "secondary" | "text" | "destructive";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary",
  highlight: "bg-amber text-on-amber",
  secondary: "border border-line bg-surface text-text",
  text: "bg-transparent text-primary",
  destructive: "bg-danger text-on-danger",
};

const BASE_CLASSES =
  "inline-flex min-h-12 w-full items-center justify-center rounded-control px-5 " +
  "text-heading font-semibold transition-opacity " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary " +
  "active:opacity-85 disabled:cursor-not-allowed disabled:opacity-50";

/** Full-width, 48 dp minimum height, as on the tokens board. */
export function Button({ variant = "primary", className, type = "button", ...rest }: Props) {
  const classes = [BASE_CLASSES, VARIANT_CLASSES[variant], className].filter(Boolean).join(" ");
  return <button type={type} className={classes} {...rest} />;
}
