import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border font-medium text-sm whitespace-nowrap transition-all duration-300 ease-out outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-foreground text-background border-transparent shadow-[0_2px_8px_var(--shadow-ink)] hover:shadow-[0_4px_20px_var(--shadow-ink)] hover:-translate-y-0.5 relative overflow-hidden before:absolute before:inset-0 before:rounded-[inherit] before:bg-[radial-gradient(circle_at_center,var(--foreground)_0%,transparent_70%)] before:opacity-0 before:scale-0 before:transition-all before:duration-500 before:ease-out before:pointer-events-none hover:before:opacity-[0.06] hover:before:scale-100 after:absolute after:inset-0 after:bg-gradient-to-b after:from-white/10 after:to-transparent after:pointer-events-none after:z-[1]",
        outline:
          "border-border border-[1.5px] bg-transparent hover:border-foreground hover:text-foreground hover:bg-foreground/[0.02] hover:shadow-[0_2px_12px_var(--shadow-ink)] aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground border-transparent hover:bg-secondary/80 hover:shadow-[0_2px_12px_var(--shadow-ink)] aria-expanded:bg-secondary",
        ghost:
          "border-transparent text-muted-foreground hover:text-foreground relative after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:w-0 after:h-[1px] after:bg-foreground/20 after:transition-all after:duration-300 hover:after:w-3/4 aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive border-transparent hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        link: "text-foreground underline-offset-4 hover:underline border-transparent decoration-1 underline-offset-[6px]",
        vermilion:
          "bg-primary text-primary-foreground border-transparent shadow-[0_2px_8px_var(--shadow-primary)] hover:bg-primary/90 hover:shadow-[0_4px_20px_var(--shadow-primary)] hover:-translate-y-0.5 active:scale-[0.97] relative overflow-hidden after:absolute after:inset-0 after:bg-gradient-to-b after:from-white/10 after:to-transparent after:pointer-events-none after:z-[1] before:absolute before:inset-0 before:rounded-[inherit] before:bg-[radial-gradient(circle_at_center,white_0%,transparent_70%)] before:opacity-0 before:scale-0 before:transition-all before:duration-500 before:ease-out before:pointer-events-none hover:before:opacity-[0.08] hover:before:scale-100",
      },
      size: {
        default: "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 rounded-md px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-md px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs": "size-6 rounded-md in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 rounded-md in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
