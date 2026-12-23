import type { CSSProperties } from "react";

type FormStyle = { name: string; img: string; value: string; css: CSSProperties };

const Style: FormStyle[] = [
  { name: "default", img: "/default.png", value: "none", css: {} },
  { name: "retro", img: "/retro.png", value: "5px 5px 0px black", css: { boxShadow: "5px 5px 0px black" } },
  { name: "border", img: "/border.png", value: " 2px solid", css: { border: "2px solid" } },
];

export default Style;
