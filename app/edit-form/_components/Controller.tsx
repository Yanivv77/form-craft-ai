"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import GradientBg from "@/app/_data/GradientBg";
import Style from "@/app/_data/Style";
import Themes from "@/app/_data/Themes";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FormSettings } from "@/lib/form-settings";
import { cn } from "@/lib/utils";

const COLLAPSED_BACKGROUNDS = 6;

type Props = { settings: FormSettings; onChange: (change: Partial<FormSettings>) => void };

export default function Controller({ settings, onChange }: Props) {
  const t = useTranslations("editor.controller");
  const [showAll, setShowAll] = useState(false);
  const backgrounds = showAll ? GradientBg : GradientBg.slice(0, COLLAPSED_BACKGROUNDS);

  return (
    <div>
      <h2 className="mb-2 text-sm font-medium">{t("themes")}</h2>
      <Select dir={useLocale() === "he" ? "rtl" : "ltr"} value={settings.theme} onValueChange={(theme) => onChange({ theme })}>
        <SelectTrigger className="w-full" aria-label={t("themes")}>
          <SelectValue placeholder={t("select.themePlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          {Themes.map(({ theme, primary, secondary, accent, neutral }) => (
            <SelectItem value={theme} key={theme}>
              <div className="flex gap-3 capitalize">
                <div className="flex overflow-hidden rounded-md">
                  {[primary, secondary, accent, neutral].map((color, index) => (
                    <div key={index} className="h-5 w-5" style={{ backgroundColor: color }} />
                  ))}
                </div>
                {theme}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <h2 className="mb-2 mt-8 text-sm font-medium">{t("background")}</h2>
      <div className="grid grid-cols-3 gap-3">
        {backgrounds.map(({ name, gradient }) => (
          <button
            key={name}
            type="button"
            aria-label={name || t("none")}
            aria-pressed={settings.background === gradient}
            onClick={() => onChange({ background: gradient })}
            className="flex h-16 w-full items-center justify-center rounded-lg border text-[13px] text-muted-foreground ring-offset-2 ring-offset-card transition-shadow hover:ring-2 hover:ring-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-primary"
            style={{ backgroundImage: gradient }}
          >
            {!gradient && t("none")}
          </button>
        ))}
      </div>
      <Button variant="ghost" size="sm" className="mt-2 w-full text-muted-foreground" onClick={() => setShowAll(!showAll)}>
        {showAll ? t("showLess") : t("showMore")}
      </Button>

      <h2 className="mb-2 mt-6 text-sm font-medium">{t("style")}</h2>
      <div className="grid grid-cols-3 gap-3">
        {Style.map(({ name, img, value }) => (
          <button
            key={name}
            type="button"
            aria-pressed={settings.style === value}
            onClick={() => onChange({ style: value })}
            className="group text-[13px] capitalize text-muted-foreground focus-visible:outline-none aria-pressed:text-foreground"
          >
            <Image
              src={img}
              width={120}
              height={80}
              alt=""
              className={cn(
                "mb-2 h-16 w-full rounded-lg object-cover ring-offset-2 ring-offset-card transition-shadow group-hover:ring-2 group-hover:ring-input group-focus-visible:ring-2 group-focus-visible:ring-ring",
                settings.style === value && "ring-2 ring-primary group-hover:ring-primary",
              )}
            />
            {name}
          </button>
        ))}
      </div>

      <div className="mt-8 flex items-start gap-3 border-t pt-5">
        <Checkbox
          id="enabledSignIn"
          checked={settings.enabledSignIn}
          onCheckedChange={(checked) => onChange({ enabledSignIn: checked === true })}
        />
        <Label htmlFor="enabledSignIn" className="leading-5">{t("authentication.label")}</Label>
      </div>
    </div>
  );
}
