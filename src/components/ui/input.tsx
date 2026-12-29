import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@/lib/utils"

function Input({ className, type, variant = "default", ...props }: React.ComponentProps<"input"> & { variant?: "default" | "ink" }) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 bg-background px-2.5 py-1 text-base transition-all duration-300 outline-none",
        "file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        "placeholder:text-muted-foreground/75",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "md:text-sm",
        variant === "ink"
          ? [
            "rounded-none border-0 border-b-[1.5px] border-border",
            "focus-visible:border-foreground focus-visible:border-b-2 focus-visible:shadow-none focus-visible:ring-0",
            "aria-invalid:border-destructive",
          ]
          : [
            "rounded-lg border border-input",
            "focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:shadow-[0_0_0_3px_var(--shadow-primary)]",
            "disabled:bg-input/50",
            "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
            "dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
          ],
        className
      )}
      {...props}
    />
  )
}

export { Input }
