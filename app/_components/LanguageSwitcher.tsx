"use client";

import { Globe2 } from "lucide-react";
import { useLocale } from "next-intl";
import { setLocale } from "@/app/actions";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function LanguageSwitcher() {
  const locale = useLocale();

  return (
    <Select value={locale} onValueChange={setLocale}>
      <SelectTrigger aria-label="Language" className="h-10 w-auto gap-2 border-0 px-2 font-medium shadow-none hover:bg-accent hover:text-accent-foreground">
        <Globe2 aria-hidden="true" size={18} />
        <SelectValue>{locale === "en" ? "English" : "עברית"}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="en">English</SelectItem>
        <SelectItem value="he">עברית</SelectItem>
      </SelectContent>
    </Select>
  );
}
