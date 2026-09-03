import { cn } from "@/lib/utils";
import { Slot } from "@radix-ui/react-slot";
import { type ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  asChild?: boolean;
}

const VARIANTS = {
  primary:
    "bg-site-orange text-white hover:bg-site-orange-dark active:bg-site-orange-dark",
  secondary: "bg-charcoal-900 text-white hover:bg-charcoal-800",
  outline:
    "border border-charcoal-700/30 text-charcoal-900 dark:text-concrete-100 dark:border-concrete-100/20 hover:bg-charcoal-900/5 dark:hover:bg-white/5",
  ghost:
    "text-charcoal-900 dark:text-concrete-100 hover:bg-charcoal-900/5 dark:hover:bg-white/5",
  danger: "bg-site-red text-white hover:bg-site-red/90",
};

const SIZES = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = "primary", size = "md", asChild = false, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button";

    return (
      <Comp
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-orange focus-visible:ring-offset-2",
          VARIANTS[variant],
          SIZES[size],
          className,
        )}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";
