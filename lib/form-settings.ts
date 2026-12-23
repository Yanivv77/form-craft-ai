import { z } from "zod";
import GradientBg from "@/app/_data/GradientBg";
import Style from "@/app/_data/Style";
import Themes from "@/app/_data/Themes";

export const formSettings = z.object({
  theme: z.enum(Themes.map((t) => t.theme)),
  background: z.enum(GradientBg.map((bg) => bg.gradient)),
  style: z.enum(Style.map((s) => s.value)),
  enabledSignIn: z.boolean(),
});

export type FormSettings = z.infer<typeof formSettings>;
