import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, GraduationCap, X } from "lucide-react";
import "./tutorial.css";

const steps = [
  [
    "Home",
    "Start with Home",
    "Ask a question with a model from Models, or search your Library offline. Press ⌘J to come back here.",
  ],
  [
    "Build",
    "Start a project",
    "Use ⌘N for a fresh workspace, or choose Open project in Build to work in a folder. Each workspace remembers its layout.",
  ],
  [
    "Terminal",
    "Run a local shell",
    "Press ⌘T to open a shell on this Mac. Terminal focuses one session. After reopening the app, choose Start session for a fresh shell. Previous commands won’t run again.",
  ],
  [
    "Apps",
    "Open an app",
    "Find Brand Deals here to track a campaign from inquiry to payment. Its records stay in the current workspace.",
  ],
  [
    "Agents",
    "Explore your team",
    "Create a manager and workers in Studio, then assign a task in Runs. External providers require permission. Demo events are separate.",
  ],
  [
    "Usage",
    "Track usage",
    "Enter usage records manually and filter them by provider or date. Simulation lets you try the charts with sample data.",
  ],
  [
    "Settings",
    "Make it yours",
    "Change the wallpaper, adjust terminal text size or reduce motion. Press ⌘, to return to Settings anytime.",
  ],
  [
    "commands",
    "Find any command",
    "Press ⌘K to switch workspaces, save a layout or find an agent. You can replay this tour anytime from Tutorial in the left sidebar.",
  ],
] as const;

export default function Tutorial({ onDismiss }: { onDismiss: () => void }) {
  const [index, setIndex] = useState(0);
  const modal = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const [target, title, description] = steps[index];
  const last = index === steps.length - 1;
  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>(".tour-next")?.focus();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    const el =
      document.querySelector<HTMLElement>('[data-tour="' + target + '"]') ??
      document.querySelector<HTMLElement>('[data-tour="Build"]')!;
    el.scrollIntoView({ block: "nearest" });
    const ring = frame.current!,
      tip = card.current!;
    function position() {
      const r = el.getBoundingClientRect();
      const right = r.right + 18 + tip.offsetWidth <= innerWidth - 12;
      const x = right
        ? r.right + 18
        : Math.max(
            12,
            Math.min(
              innerWidth - tip.offsetWidth - 12,
              r.right - tip.offsetWidth,
            ),
          );
      const center = r.top + r.height / 2;
      const above = r.top >= tip.offsetHeight + 34;
      const y = right
        ? Math.max(
            16,
            Math.min(
              innerHeight - tip.offsetHeight - 16,
              center - tip.offsetHeight / 2,
            ),
          )
        : above
          ? r.top - tip.offsetHeight - 18
          : r.bottom + 18;
      Object.assign(ring.style, {
        left: r.left - 3 + "px",
        top: r.top - 3 + "px",
        width: r.width + 6 + "px",
        height: r.height + 6 + "px",
      });
      Object.assign(tip.style, { left: x + "px", top: y + "px" });
      tip.dataset.side = right ? "right" : above ? "above" : "below";
      tip.style.setProperty(
        "--pointer",
        Math.max(
          18,
          Math.min(
            (right ? tip.offsetHeight : tip.offsetWidth) - 18,
            right ? center - y : r.left + r.width / 2 - x,
          ),
        ) + "px",
      );
    }
    position();
    const observer = new ResizeObserver(position);
    [el, tip, document.body].forEach((node) => observer.observe(node));
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [target]);
  function next() {
    if (last) onDismiss();
    else setIndex(index + 1);
  }
  function previous() {
    setIndex(Math.max(0, index - 1));
  }
  return (
    <dialog
      className="tour"
      ref={modal}
      aria-labelledby="tour-heading"
      aria-describedby="tour-text"
      onCancel={(e) => {
        e.preventDefault();
        onDismiss();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          if (!e.repeat) (e.key === "ArrowRight" ? next : previous)();
        }
      }}
    >
      <div className="tour-focus" ref={frame} />
      <section className="tour-card glass" ref={card}>
        <div className="row">
          <GraduationCap />
          <span>Quick tour</span>
          <span className="spacer" />
          <small>
            {index + 1} of {steps.length}
          </small>
          <button
            title="Close tutorial (Esc)"
            aria-label="Close tutorial"
            onClick={onDismiss}
          >
            <X />
          </button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h2 id="tour-heading">{title}</h2>
          <p id="tour-text">{description}</p>
        </div>
        <footer className="row">
          <button onClick={onDismiss}>Skip tour</button>
          <span className="spacer" />
          <button disabled={!index} onClick={previous}>
            <ChevronLeft />
            Back
          </button>
          <button className="tour-next" onClick={next}>
            {last ? "Finish" : "Next"}
            {!last && <ChevronRight />}
          </button>
        </footer>
      </section>
    </dialog>
  );
}
