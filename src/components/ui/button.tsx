import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type PointerEvent } from "react";
import { cn } from "@/utils/cn";
import { SPRING_ELASTIC } from "@/utils/motion";

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-lg text-sm font-medium whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "text-white [background-image:var(--primary-gradient)] hover:brightness-110 [box-shadow:inset_0_1px_0_rgba(255,255,255,0.3),0_4px_14px_rgba(84,139,255,0.32)]",
        secondary:
          "border border-border-default bg-surface/92 text-text-primary hover:bg-surface-hover hover:border-border-strong [box-shadow:var(--shadow-sm)]",
        ghost: "text-text-secondary hover:bg-surface-hover/80 hover:text-text-primary",
        subtle: "bg-accent-soft text-accent border border-accent-border hover:bg-accent/20",
        danger:
          "border border-danger/35 bg-danger-soft text-danger hover:bg-danger/20",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-3.5 text-sm",
        lg: "h-10 px-4 text-sm",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
);

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

export interface ButtonProps
  extends Omit<
      ButtonHTMLAttributes<HTMLButtonElement>,
      "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
    >,
    VariantProps<typeof buttonVariants> {}

export function Button({
  className,
  variant,
  size,
  type = "button",
  onPointerDown,
  children,
  ...props
}: ButtonProps) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const nextId = useRef(0);
  const timersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers) {
        window.clearTimeout(t);
      }
      timers.clear();
    };
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(event);
    if (props.disabled) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const rSize = Math.max(rect.width, rect.height) * 0.75;
    const id = nextId.current++;
    setRipples((prev) => [...prev.slice(-2), { id, x, y, size: rSize }]);
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 520);
    timersRef.current.add(timer);
  };

  return (
    <motion.button
      type={type}
      whileTap={props.disabled ? undefined : { scale: 0.962 }}
      transition={SPRING_ELASTIC}
      onPointerDown={handlePointerDown}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="fk-ripple-dot"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
      <span className="relative z-[1] inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </motion.button>
  );
}
