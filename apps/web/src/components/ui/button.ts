import { cva } from "class-variance-authority";

/** The desktop app's buttons, high enough for a thumb. */
export const button = cva(
  "inline-flex min-h-11 items-center justify-center rounded-2xl border px-4 py-1.5 text-center font-medium transition-all outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:border-background",
        outline: "bg-background hover:bg-muted",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

/** 16px text, or iPhones zoom in on a tap. With a clear edge, to be seen in a bright hall. */
export const input =
  "h-11 w-full min-w-0 rounded-2xl border border-muted-foreground/75 bg-background px-3 text-base transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/50";
