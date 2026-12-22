import { cn } from "@/lib/utils";

export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg" | "icon";
  className?: string;
} = {}) {
  const variants = {
    primary:
      "bg-[#36C98F] text-[#0D1117] hover:bg-[#2FB680] font-semibold border border-transparent",
    secondary:
      "bg-[#1C2530] text-[#E6EDF3] hover:bg-[#24303E] border border-[#2A3441] font-medium",
    outline:
      "bg-transparent text-[#E6EDF3] hover:bg-[#1C2530] border border-[#2A3441] font-medium",
    ghost:
      "bg-transparent text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#1C2530] border border-transparent font-medium",
    danger:
      "bg-[#F06C75]/15 text-[#F06C75] hover:bg-[#F06C75]/25 border border-[#F06C75]/35 font-medium",
  };

  const sizes = {
    sm: "h-8 px-3 text-xs rounded-md gap-1.5",
    md: "h-9 px-4 text-sm rounded-md gap-2",
    lg: "h-10 px-5 text-sm rounded-md gap-2",
    icon: "h-9 w-9 p-0 rounded-md justify-center",
  };

  return cn(
    "inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D1117]",
    variants[variant],
    sizes[size],
    className,
  );
}
