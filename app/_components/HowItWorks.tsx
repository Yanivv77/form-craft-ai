import { Check, FileSpreadsheet, Link2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import PlayOnView from "./PlayOnView";

// One color per question. It marks the phrase, the question it becomes, and its column of answers.
const QUESTIONS = [
  { id: "name", line: "bg-tab-yellow", stroke: "stroke-tab-yellow" },
  { id: "ticket", line: "bg-tab-red", stroke: "stroke-tab-red" },
  { id: "days", line: "bg-tab-blue", stroke: "stroke-tab-blue" },
] as const;

// Heights inside the panels on a wide screen, in pixels from the top. The threads between the panels join them.
const PANEL_HEIGHT = 424;
const PHRASE_Y = [170, 226, 282];
const QUESTION_Y = [106, 200, 294];
const LINK_Y = [44, 50, 56];

/** Follows three questions from the prompt, through the form, to the answers. */
export default function HowItWorks() {
  const t = useTranslations("hero");

  return (
    <section id="how-it-works" className="bg-band py-16 text-band-foreground md:py-24">
      <div className="mx-auto w-[88%] max-w-[1220px]">
        <h2 className="max-w-[18ch] text-balance text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl sm:leading-[1.1] rtl:tracking-normal">{t("howItWorks")}</h2>
        <ol className="mx-auto mt-12 grid max-w-[560px] grid-cols-1 lg:max-w-none lg:grid-cols-3 lg:grid-rows-[auto_auto] lg:gap-x-12 xl:gap-x-[72px]">
          <Step number={1} panel={<Prompt />} />
          <Step number={2} panel={<Draft />} threads={{ from: PHRASE_Y, to: QUESTION_Y }} />
          <Step number={3} panel={<Answers />} threads={{ from: QUESTION_Y, to: LINK_Y }} />
        </ol>
      </div>
    </section>
  );
}

type Threads = { from: number[]; to: number[] };

function Step({ number, panel, threads }: { number: 1 | 2 | 3; panel: ReactNode; threads?: Threads }) {
  const t = useTranslations("hero.steps");

  return (
    <PlayOnView className="flow-step min-w-0 lg:row-span-2 lg:grid lg:grid-cols-[minmax(0,1fr)] lg:grid-rows-subgrid">
      <div className={cn("relative pb-6 lg:pb-7 lg:ps-0 lg:pt-0", threads && "ps-12 pt-10")}>
        {threads && (
          <div aria-hidden="true" className="absolute inset-y-0 start-2 flex gap-2 lg:hidden">
            {QUESTIONS.map(({ id, line }, index) => (
              <span key={id} style={order(index)} className={cn("flow-drop w-[3px]", line)} />
            ))}
          </div>
        )}
        <h3 className="flex items-center gap-3 text-2xl font-semibold tracking-tight rtl:tracking-normal">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-band-foreground text-base tabular-nums text-band">{number}</span>
          {t(`step${number}Title`)}
        </h3>
        <p className="mt-3 max-w-[24rem] text-pretty text-[17px] leading-7 opacity-85">{t(`step${number}Description`)}</p>
      </div>
      <div aria-hidden="true" style={{ "--panel": `${PANEL_HEIGHT}px` } as CSSProperties} className="relative rounded-2xl bg-card text-foreground lg:h-[--panel]">
        {threads && QUESTIONS.map(({ id, stroke }, index) => (
          <svg
            key={id}
            style={order(index)}
            viewBox={`0 0 100 ${PANEL_HEIGHT}`}
            preserveAspectRatio="none"
            className="flow-thread absolute end-full top-0 hidden h-full w-12 overflow-visible lg:block xl:w-[72px] rtl:-scale-x-100"
          >
            <path
              d={`M0 ${threads.from[index]} C55 ${threads.from[index]} 45 ${threads.to[index]} 100 ${threads.to[index]}`}
              vectorEffect="non-scaling-stroke"
              className={cn("fill-none stroke-[3px]", stroke)}
            />
          </svg>
        ))}
        {panel}
      </div>
    </PlayOnView>
  );
}

function Prompt() {
  const t = useTranslations("hero.flow");

  return (
    <div className="flex h-full flex-col p-6 pb-7">
      <p className="text-pretty text-xl font-medium leading-8 lg:h-[92px]">{t("prompt.intro")}</p>
      {QUESTIONS.map(({ id, line }, index) => (
        <p key={id} className="relative flex h-14 items-end whitespace-nowrap pb-2 text-xl font-medium">
          {t(`prompt.${id}`)}
          <span style={order(index)} className={cn("flow-line absolute bottom-0 end-0 lg:-end-6 start-0 h-[3px]", line)} />
        </p>
      ))}
      <p className="mt-8 flex h-11 items-center self-start rounded-md bg-primary px-5 text-[15px] font-medium text-primary-foreground lg:mt-auto">
        {t("prompt.create")}
      </p>
    </div>
  );
}

function Draft() {
  const t = useTranslations("hero.flow");
  const field = "h-11 rounded-md border border-input";

  const controls = {
    name: <div className={field} />,
    ticket: <Choices shape="rounded-full" options={[t("ticket.full"), t("ticket.student")]} />,
    days: <Choices shape="rounded-[4px]" options={[t("days.wed"), t("days.thu"), t("days.fri")]} />,
  };

  return (
    <div className="flex h-full flex-col p-6 pb-7">
      <p className="h-9 text-xl font-semibold">{t("title")}</p>
      {QUESTIONS.map(({ id, line }, index) => (
        <div key={id} className="relative h-[94px]">
          {["-start-[31px]", "-end-[31px]"].map((edge) => (
            <span key={edge} style={order(index)} className={cn("flow-pop absolute top-[39px] hidden size-3.5 rounded-full ring-[3px] ring-card lg:block", edge, line)} />
          ))}
          <div style={order(index)} className="flow-rise pt-2">
            <p className="mb-1.5 flex items-center gap-2 text-[15px] font-medium">
              <span className={cn("size-2.5 rounded-full lg:hidden", line)} />{t(`${id}.label`)}
            </p>
            {controls[id]}
          </div>
        </div>
      ))}
      <p className="mt-4 grid h-11 place-items-center rounded-md bg-primary text-[15px] font-medium text-primary-foreground lg:mt-auto">{t("submit")}</p>
    </div>
  );
}

function Choices({ shape, options }: { shape: string; options: string[] }) {
  return (
    <div className="flex h-11 items-center gap-x-5 whitespace-nowrap text-[15px]">
      {options.map((option) => (
        <span key={option} className="flex items-center gap-2">
          <span className={cn("size-[18px] shrink-0 border-[1.5px] border-muted-foreground", shape)} />{option}
        </span>
      ))}
    </div>
  );
}

function Answers() {
  const t = useTranslations("hero.flow");

  return (
    <div className="flex h-full flex-col p-6 pb-7">
      <p className="flex h-[52px] items-center gap-2.5 rounded-full border-2 border-foreground px-4 text-[15px] font-medium lg:gap-2 lg:px-3 lg:text-sm xl:px-4 xl:text-[15px]">
        <Link2 className="size-5 shrink-0" />
        <span className="truncate">{t("title")}</span>
        <span className="flow-pop ms-auto flex shrink-0 items-center gap-1 text-primary"><Check className="size-4" />{t("shared")}</span>
      </p>
      <table className="mt-7 w-full table-fixed text-[15px]">
        <thead>
          <tr>
            {QUESTIONS.map(({ id, line }) => (
              <th key={id} className="relative h-10 p-0 pe-2 text-start font-semibold">
                {t(`${id}.column`)}
                <span className={cn("absolute bottom-0 end-1.5 start-0 h-[3px]", line)} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {([1, 2, 3] as const).map((row) => (
            <tr key={row} style={order(row - 1)} className="flow-rise border-b">
              {QUESTIONS.map(({ id }) => (
                <td key={id} className="h-12 truncate p-0 pe-2">{t(`${id}.answer${row}`)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-8 flex h-11 items-center gap-2 self-start rounded-md border border-input px-4 text-[15px] font-medium lg:mt-auto">
        <FileSpreadsheet className="size-[18px] text-primary" />{t("export")}
      </p>
    </div>
  );
}

const order = (index: number) => ({ "--order": index }) as CSSProperties;
