import { useRef, useState } from "react";
import { saveDefinition } from "@/app/actions";
import type { FormDefinition } from "@/lib/form-definition";
import type { SavedForm } from "@/lib/forms";

export type SaveState = "saved" | "saving" | "failed" | "changedElsewhere";

/** The form being edited, and whether what is on screen is also what is stored. */
export function useSavedDefinition(form: SavedForm, onSaved: () => void) {
  const [definition, setDefinition] = useState(form.definition);
  const [state, setState] = useState<SaveState>("saved");
  const stored = useRef(form.definition);
  const latest = useRef(form.definition);
  const saving = useRef(false);
  /** Sent, but not confirmed. The server may have stored it even when the reply never came. */
  const unconfirmed = useRef<FormDefinition>(undefined);

  /** Saves one version at a time, each as an edit of the one before. Also retries after a failure. */
  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    setState("saving");
    let result: SaveState = "saved";
    while (result === "saved" && latest.current !== stored.current) {
      // After a failure the same version goes first again. Skipping it would look like someone else's edit.
      const sent = (unconfirmed.current ??= latest.current);
      const reply = await saveDefinition(form.id, sent, stored.current).catch(() => "failed" as const);
      if (reply === "saved") {
        stored.current = sent;
        unconfirmed.current = undefined;
      } else result = reply === "notFound" ? "failed" : reply;
    }
    saving.current = false;
    setState(result);
    if (result === "saved") onSaved();
  };

  const update = (change: Partial<FormDefinition>) => {
    latest.current = { ...latest.current, ...change };
    setDefinition(latest.current);
    void save();
  };

  /** Shows a version the server has already stored. */
  const replace = (next: FormDefinition) => {
    stored.current = latest.current = next;
    setDefinition(next);
  };

  return { definition, state, update, save, replace };
}
