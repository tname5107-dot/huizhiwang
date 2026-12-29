import { Separator as SeparatorPrimitive } from "@base-ui/react/separator"
import { cn } from "@/lib/utils"

function Separator({
  className,
  orientation = "horizontal",
  variant = "default",
  ...props
}: SeparatorPrimitive.Props & { variant?: "default" | "ink" | "thick" }) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={cn(
        "shrink-0 data-horizontal:w-full data-vertical:self-stretch",
        variant === "default" && "bg-border data-horizontal:h-px data-vertical:w-px",
        variant === "ink" && "data-horizontal:h-px data-vertical:w-px bg-gradient-to-r from-transparent via-border/50 to-transparent",
        variant === "thick" && "data-horizontal:h-0.5 data-vertical:w-0.5 bg-gradient-to-r from-transparent from-10% via-foreground/20 via-50% to-transparent to-90%",
        className
      )}
      {...props}
    />
  )
}

export { Separator }
