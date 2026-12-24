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
    "inline-flex items-center justify-center font-display font-bold tracking-wide rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 focus:ring-offset-[#FFFBF5] disabled:opacity-50";

  const variants: Record<string, string> = {
    primary:
      "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black hover:from-amber-300 hover:to-orange-500 shadow-md shadow-amber-500/25 hover:shadow-lg hover:-translate-y-0.5",
    secondary:
      "bg-white text-slate-900 border border-amber-200 hover:bg-amber-50 hover:border-orange-300 hover:-translate-y-0.5",
    danger: "bg-red-600 text-white hover:bg-red-700 shadow-md shadow-red-600/20",
    ghost: "bg-transparent text-slate-600 hover:text-slate-900 hover:bg-amber-50",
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
