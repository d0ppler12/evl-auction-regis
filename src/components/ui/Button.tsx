"use client";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center font-display font-bold tracking-wide rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-[#FFFDF9] disabled:opacity-50";

  const variants: Record<string, string> = {
    primary:
      "bg-sky-600 text-white hover:bg-sky-700 shadow-md shadow-sky-600/20 hover:shadow-lg hover:-translate-y-0.5",
    secondary:
      "bg-white text-slate-800 border border-sky-200 hover:bg-sky-50 hover:border-sky-300 hover:-translate-y-0.5",
    danger: "bg-rose-600 text-white hover:bg-rose-700 shadow-md shadow-rose-500/20",
    ghost: "bg-transparent text-slate-600 hover:text-slate-900 hover:bg-sky-50",
  };

  const sizes: Record<string, string> = {
    sm: "h-10 px-5 text-sm",
    md: "h-12 px-6 text-base",
    lg: "h-14 px-8 text-lg",
  };

  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      className={cn(base, variants[variant], sizes[size], className)}
      {...(props as any)}
    >
      {children}
    </motion.button>
  );
}
