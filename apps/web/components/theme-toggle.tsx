"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Ndërro temën (Light / Dark)"
      title="Ndërro temën"
      className={className}
    >
      <Sun className="h-4 w-4 block dark:hidden text-amber-500" />
      <Moon className="h-4 w-4 hidden dark:block text-sky-300" />
    </Button>
  );
}
