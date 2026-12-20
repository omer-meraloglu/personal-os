import { runStore } from "../agents/runner";
const categories = [
  ["Agent definitions", "personal.os.registry.1:"],
  ["Run history", "personal.os.runs.1:"],
  ["Deals", "deals.v1."],
  ["Usage", "usage.v1."],
] as const;
export default function WorkspacePrivacy({
  workspace,
  active,
  say,
}: {
  workspace: string;
  active: boolean;
  say: (s: string) => void;
}) {
  const store = runStore(workspace);
  return (
    <details>
      <summary>Agent and ledger data</summary>
      <p>
        These records are stored separately in this workspace without library
        encryption. Exports are plain text. Clearing a category cannot be
        undone. Starter agents may reappear.
      </p>
      {active && <p>Stop the active team before clearing data.</p>}
      {categories.map(([name, prefix]) => {
        const key = prefix + workspace;
        const history = prefix === "personal.os.runs.1:";
        return (
          <div className="retention" key={key}>
            {name}
            <button
              aria-label={"Export " + name}
              onClick={async () => {
                try {
                  const raw = localStorage.getItem(key);
                  const data =
                    history && !store.snapshot().error
                      ? store.snapshot().runs
                      : raw && JSON.parse(raw);
                  if (!data || (Array.isArray(data) && !data.length))
                    return say("No saved " + name.toLowerCase() + ".");
                  await window.os!.exportFile(
                    JSON.stringify(
                      { category: name, workspace, data },
                      null,
                      2,
                    ),
                  );
                } catch {
                  say("Could not export " + name.toLowerCase() + ".");
                }
              }}
            >
              Export
            </button>
            <button
              disabled={active}
              aria-label={"Clear " + name}
              onClick={() => {
                if (
                  !confirm(
                    "Permanently clear " +
                      name.toLowerCase() +
                      " in this workspace?",
                  )
                )
                  return;
                try {
                  if (history) {
                    if (!store.clearHistory())
                      return say("Run history is in use or locked.");
                  } else localStorage.removeItem(key);
                  say(name + " cleared.");
                } catch {
                  say("Could not clear " + name.toLowerCase() + ".");
                }
              }}
            >
              Clear
            </button>
          </div>
        );
      })}
    </details>
  );
}
