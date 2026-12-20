import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Sun, Cloud, SquareTerminal } from "lucide-react";
import { snapshots, watch, type Subscription } from "./limits";

export default function Subscriptions({
  compact,
  open,
  active,
  settings,
}: {
  compact: boolean;
  open: (kind: Subscription) => void;
  active: (kind: Subscription) => boolean;
  settings: () => void;
}) {
  const readings = useSyncExternalStore(watch, snapshots);
  const [kind, select] = useState<Subscription>("claude");
  const pop = useRef<HTMLDivElement>(null);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const name = (k: Subscription) => (k === "claude" ? "Claude" : "Codex");
  const value = (k: Subscription) => {
    const v = readings[k];
    return v && now - v.at < 15 * 60000 ? v : undefined;
  };
  const current = value(kind);
  const cmd = kind === "claude" ? "/usage" : "/status";
  const percent = (v?: number) => (v == null ? "—" : v + "%");
  return (
    <>
      <div className="plans">
        {(["claude", "codex"] as const).map((k) => {
          const v = value(k),
            amount = v?.session ?? v?.weekly;
          return (
            <button
              className="provider"
              key={k}
              aria-label={name(k) + " subscription"}
              title={
                name(k) +
                " · " +
                (v
                  ? percent(amount) +
                    (v.session == null ? " weekly left" : " session left")
                  : "Check remaining usage")
              }
              aria-haspopup="dialog"
              onClick={() => {
                select(k);
                tick(Date.now());
                pop.current?.showPopover();
              }}
            >
              {k === "claude" ? <Sun /> : <Cloud />}
              {!compact && (
                <>
                  {name(k)}
                  <small>{percent(amount)}</small>
                </>
              )}
              {amount !== undefined && !compact && (
                <span className={"limitTrack " + k}>
                  <span style={{ width: amount + "%" }} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        popover="auto"
        role="dialog"
        aria-label="Subscription usage"
        ref={pop}
        className="planCard glass"
      >
        <strong>{name(kind)} · Remaining</strong>
        {(["session", "weekly"] as const).map((key) => (
          <div key={key} className="row">
            <span>{key === "session" ? "5 hours" : "Weekly"}</span>
            <span className="spacer" />
            {percent(current?.[key])}
          </div>
        ))}
        {current && (
          <small>
            Last seen at {new Date(current.at).toLocaleTimeString()}
          </small>
        )}
        <p>
          Run <code>{cmd}</code> in the signed-in terminal to refresh. Readings
          expire after 15 minutes.
        </p>
        <button
          className="primary"
          onClick={() => {
            pop.current?.hidePopover();
            open(kind);
          }}
        >
          <SquareTerminal />
          {active(kind) ? "Show" : "Open"} {name(kind)} terminal
        </button>
        <button
          onClick={() => {
            pop.current?.hidePopover();
            settings();
          }}
        >
          Manage providers
        </button>
      </div>
    </>
  );
}
