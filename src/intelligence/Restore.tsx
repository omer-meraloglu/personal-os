import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { restorePlan } from "./backup";
import type { Entry } from "./data";
import type { Write } from "./Home";
export default function Restore({
  items,
  write,
  say,
}: {
  items: Entry[];
  write: Write;
  say: (s: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [plan, setPlan] = useState<
    ReturnType<typeof restorePlan> & { baseline: Entry[] }
  >();
  const [saving, busy] = useState(false);
  return (
    <>
      <button disabled={saving} onClick={() => picker.current?.click()}>
        <Upload />
        Restore library
      </button>
      <input
        hidden
        ref={picker}
        type="file"
        accept=".json"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setPlan(undefined);
          try {
            if (file.size > 16 * 1024 * 1024) throw Error();
            const preview = restorePlan(await file.text(), items);
            if (!preview.add.length) {
              say("No new records in this copy.");
              return;
            }
            setPlan({ ...preview, baseline: items });
          } catch {
            say("Invalid or oversized library copy. No records were changed.");
          }
        }}
      />
      {plan && (
        <section className="restorePreview">
          <h3>Restore from {plan.from}?</h3>
          <p>
            Add {plan.add.length} records to this workspace. Skip {plan.skipped}{" "}
            duplicate or conflicting records. Existing data stays intact.
            Restored workflows require manual review. Rebuild local embeddings
            after restoring.
          </p>
          <button
            className="primary"
            disabled={saving}
            onClick={async () => {
              if (plan.baseline !== items) {
                setPlan(undefined);
                say(
                  "Library changed. Choose the backup again to review changes.",
                );
                return;
              }
              busy(true);
              if (await write(plan.add)) {
                say("Restored " + plan.add.length + " records.");
                setPlan(undefined);
              }
              busy(false);
            }}
          >
            Confirm restore
          </button>
          <button disabled={saving} onClick={() => setPlan(undefined)}>
            Cancel
          </button>
        </section>
      )}
    </>
  );
}
