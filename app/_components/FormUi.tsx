"use client";

import { CircleAlert } from "lucide-react";
import { useLocale } from "next-intl";
import type { ComponentProps, FormEventHandler, ReactNode } from "react";
import Style from "@/app/_data/Style";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  checkboxOptions,
  MAX_ANSWER_LENGTH,
  own,
  toSections,
  type FieldType,
  type FormAnswers,
  type FormDefinition,
  type FormField,
  type FormSection,
} from "@/lib/form-definition";

// The form wears a daisyUI theme, so its controls take their colors from that theme and not from the app.
const CONTROL =
  "border-base-content/20 bg-transparent placeholder:text-base-content/50 focus-visible:ring-[oklch(var(--p))] focus:ring-[oklch(var(--p))]";
const CHOICE =
  "border-base-content/40 bg-transparent text-[oklch(var(--p))] focus-visible:ring-[oklch(var(--p))] data-[state=checked]:border-[oklch(var(--p))]";
const CHOICES = "flex flex-wrap gap-x-6 gap-y-3";
const REQUIRED = "after:ms-0.5 after:content-['*']";

/** Past this many fields a form gets a wider sheet, with its short fields side by side. */
const LONG_FORM = 8;
const FULL_WIDTH = new Set<FieldType>(["textarea", "radio", "checkbox"]);

/** What the editor adds to the form. */
type EditorSlots = {
  titleActions: ReactNode;
  sectionActions: (section: FormSection) => ReactNode;
  sectionFooter: (section: FormSection) => ReactNode;
  fieldActions: (field: FormField) => ReactNode;
};

type FieldState = {
  /** Answers to start with. */
  answers?: FormAnswers;
  /** What is wrong with an answer, by field name. */
  problems?: Record<string, string>;
};

type Props = FieldState & {
  definition: FormDefinition;
  theme: string;
  style: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onChange?: FormEventHandler<HTMLFormElement>;
  /** Turns off the browser's own checks, for a caller that shows `problems` itself. */
  noValidate?: boolean;
  /** Shows only the section with this index. The others keep their answers. */
  step?: number;
  progress?: ReactNode;
  footer: ReactNode;
  editor?: EditorSlots;
};

export const sectionHeadingId = ({ fields }: FormSection) => `${fields[0].fieldName}-section`;
export const fieldBoxId = (fieldName: string) => `${fieldName}-field`;
const problemId = (fieldName: string) => `${fieldName}-problem`;

/** The themed sheet a form is printed on. */
export function sheetProps(theme: string, style: string, long = false) {
  return {
    className: cn(
      "w-full rounded-2xl border border-base-content/10 bg-base-100 p-5 text-base-content shadow-sm sm:p-8",
      long ? "max-w-[760px]" : "max-w-[600px]",
    ),
    "data-theme": theme,
    style: Style.find((s) => s.value === style)?.css,
  } satisfies ComponentProps<"form"> & { "data-theme": string };
}

export default function FormUi({
  definition, theme, style, onSubmit, onChange, noValidate, step, progress, footer, editor, answers, problems,
}: Props) {
  const { formTitle, formHeading, fields } = definition;
  const long = fields.length > LONG_FORM;

  return (
    <form {...sheetProps(theme, style, long)} onSubmit={onSubmit} onChange={onChange} noValidate={noValidate}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-balance text-2xl font-medium">{formTitle}</h2>
        {editor?.titleActions}
      </div>
      <p className="mt-1 text-pretty text-sm leading-6 opacity-70">{formHeading}</p>
      {progress}

      {toSections(fields).map((section, index) => {
        const headingId = sectionHeadingId(section);
        return (
          <section
            key={headingId}
            aria-labelledby={section.title ? headingId : undefined}
            className="mt-8"
            hidden={step !== undefined && step !== index}
          >
            {section.title && (
              <div className="mb-5 flex items-end justify-between gap-2 border-b border-base-content/15 pb-3">
                <h3 id={headingId} tabIndex={-1} className="flex items-center gap-3 text-lg font-medium outline-none">
                  <span aria-hidden="true" className="grid h-6 min-w-6 place-items-center rounded-md bg-[oklch(var(--p))] px-1.5 text-[13px] tabular-nums text-[oklch(var(--pc))]">
                    {index + 1}
                  </span>
                  {section.title}
                </h3>
                {editor?.sectionActions(section)}
              </div>
            )}
            <FormFields fields={section.fields} sideBySide={long} fieldActions={editor?.fieldActions} answers={answers} problems={problems} />
            {editor?.sectionFooter(section)}
          </section>
        );
      })}
      <div className="mt-8">{footer}</div>
    </form>
  );
}

type FieldsProps = FieldState & {
  fields: FormField[];
  sideBySide?: boolean;
  fieldActions?: EditorSlots["fieldActions"];
};

export function FormFields({ fields, sideBySide = false, fieldActions, answers, problems }: FieldsProps) {
  return (
    <div className={cn("grid gap-x-5 gap-y-5", sideBySide && "grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]")}>
      {fields.map((field) => (
        <div
          key={field.fieldName}
          id={fieldBoxId(field.fieldName)}
          className={cn("min-w-0 scroll-mt-24", FULL_WIDTH.has(field.fieldType) && "col-span-full")}
        >
          <FieldInput
            field={field}
            actions={fieldActions?.(field)}
            answer={own(answers, field.fieldName)}
            problem={own(problems, field.fieldName)}
          />
        </div>
      ))}
    </div>
  );
}

type FieldInputProps = { field: FormField; actions: ReactNode; answer?: string | string[]; problem?: string };

function FieldInput({ field, actions, answer, problem }: FieldInputProps) {
  const labelId = `${field.fieldName}-label`;
  // A lone checkbox carries the label itself, so a second copy above it would only repeat it.
  const labelled = field.fieldType !== "checkbox" || field.options.length > 0;
  const control = (
    <FieldControl field={field} labelId={labelled ? labelId : undefined} answer={answer} hasProblem={Boolean(problem)} />
  );

  return (
    <>
      <div className={cn("flex items-end justify-between gap-2", labelled && "mb-2")}>
        {labelled ? (
          <Label id={labelId} htmlFor={field.fieldName} className={cn("block leading-5 opacity-80", field.required && REQUIRED)}>
            {field.label}
          </Label>
        ) : (
          control
        )}
        {actions}
      </div>
      {labelled && control}
      {problem && (
        <p id={problemId(field.fieldName)} className="mt-2 flex items-start gap-1.5 text-sm font-medium">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-error" />
          {problem}
        </p>
      )}
    </>
  );
}

type FieldControlProps = { field: FormField; labelId?: string; answer?: string | string[]; hasProblem: boolean };

function FieldControl({ field, labelId, answer, hasProblem }: FieldControlProps) {
  const { fieldName: name, required, placeholder } = field;
  const text = typeof answer === "string" ? answer : undefined;
  const described = hasProblem ? { "aria-invalid": true, "aria-describedby": problemId(name) } : {};
  const controlClass = cn(CONTROL, hasProblem && "border-error");
  // Radix controls lay out left to right unless told otherwise.
  const dir = useLocale() === "he" ? "rtl" : "ltr";

  switch (field.fieldType) {
    case "select":
      return (
        <Select name={name} required={required} dir={dir} defaultValue={text}>
          <SelectTrigger id={name} className={controlClass} {...described}>
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {field.options.map((option) => (
              <SelectItem key={option} value={option}>{option}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    case "radio":
      return (
        <RadioGroup name={name} required={required} dir={dir} defaultValue={text} aria-labelledby={labelId} className={CHOICES} {...described}>
          {field.options.map((option) => (
            <div key={option} className="flex items-center gap-2">
              <RadioGroupItem value={option} id={`${name}-${option}`} className={CHOICE} />
              <Label dir="auto" htmlFor={`${name}-${option}`} className="font-normal">{option}</Label>
            </div>
          ))}
        </RadioGroup>
      );
    case "checkbox": {
      const options = checkboxOptions(field);
      return (
        <div role="group" aria-labelledby={labelId} aria-label={labelId ? undefined : field.label} aria-describedby={described["aria-describedby"]} className={CHOICES}>
          {options.map((option) => (
            <div key={option} className="flex items-center gap-2">
              <Checkbox
                name={name}
                value={option}
                id={`${name}-${option}`}
                required={required && options.length === 1}
                defaultChecked={answer?.includes(option)}
                aria-invalid={described["aria-invalid"]}
                className={cn(
                  CHOICE,
                  "data-[state=checked]:bg-[oklch(var(--p))] data-[state=checked]:text-[oklch(var(--pc))]",
                )}
              />
              <Label dir="auto" htmlFor={`${name}-${option}`} className={cn("font-normal leading-5", !labelId && required && REQUIRED)}>{option}</Label>
            </div>
          ))}
        </div>
      );
    }
    case "textarea":
      return <Textarea id={name} name={name} required={required} placeholder={placeholder} maxLength={MAX_ANSWER_LENGTH} defaultValue={text} className={controlClass} {...described} />;
    default:
      return (
        <Input
          id={name}
          name={name}
          type={field.fieldType}
          required={required}
          placeholder={placeholder}
          maxLength={MAX_ANSWER_LENGTH}
          defaultValue={text}
          className={controlClass}
          {...described}
        />
      );
  }
}
