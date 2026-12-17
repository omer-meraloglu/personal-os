const $ = (s) => document.querySelector(s);
const all = (s) => document.querySelectorAll(s);
const icons = {
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  "arrow-up-right": "M5 19 19 5M5 5h14v14",
  "arrow-down": "M12 3v18m-7-7 7 7 7-7",
  "arrow-up": "M12 21V3m-7 7 7-7 7 7",
  "arrow-left": "M21 12H3m7-7-7 7 7 7",
  "arrow-right": "M3 12h18m-7-7 7 7-7 7",
  play: "M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z",
  x: "M5 5l14 14M5 19 19 5",
  expand: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  Workspace: "M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2ZM3 9h18M10 9v12",
  Terminal: "M3 6l6 6-6 6m9 0h9",
  Agents:
    "M8 6a4 4 0 1 0 8 0 4 4 0 1 0-8 0M2 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0M6 16l4-6m4 0 4 6M8 19h8",
  Replay: "M3 12a9 9 0 1 0 3-6l-3 3m0-6v6h6m3-2v5l4 2",
  Usage: "M3 20h18M5 16v-4m5 4V4m5 12V8m5 8V3",
};
const views = [
  [
    "Workspace",
    "tile",
    7.8,
    "Drag notes and terminals across a shared canvas, or tile them in one click. Each workspace remembers its layout when you return.",
    "A note and a shell tiled over the painted harbor",
  ],
  [
    "Terminal",
    "output",
    3.9,
    "Run zsh or Bash locally. Open a second session with ⌘T, or launch an installed coding CLI after confirming its directory.",
    "A local shell printing Hello, Personal OS",
  ],
  [
    "Agents",
    "team",
    12.4,
    "Create a manager, assign workers and give the team a task. Follow each handoff in Relay and read the combined result in Runs.",
    "A manager and three workers in Agent Studio",
  ],
  [
    "Replay",
    "failure",
    38.5,
    "Step through a recorded run and jump directly to a failed check, approval request or completion. This example uses the demo timeline.",
    "A simulated accessibility check selected in the activity timeline",
  ],
  [
    "Usage",
    "usage",
    43.1,
    "Compare costs by provider, model, project or agent. These charts show sample data. You can also enter and export your own records.",
    "Usage charts and tables populated with sample data",
  ],
];
function icon(s) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
    icons[s] +
    '"/></svg>'
  );
}
function setView(i) {
  const [name, src, time, description, alt] = views[i];
  $("#viewName").textContent = name;
  $("#copy").textContent = description;
  $("#screen").src = src + ".webp";
  $("#screen").alt = alt;
  $("#clip").dataset.play = time;
  all(".tabs button").forEach((el, j) => {
    el.setAttribute("aria-pressed", i === j);
    if (i === j) el.parentElement.scrollLeft = el.offsetLeft - 20;
  });
}
views.forEach(([name], i) => {
  const tab = document.createElement("button");
  tab.innerHTML = '<i data-icon="' + name + '"></i>' + name;
  tab.onclick = () => setView(i);
  $(".tabs").append(tab);
  const planet = document.createElement("button");
  planet.className = "planet";
  planet.innerHTML =
    '<i data-icon="' + name + '"></i><span>' + name + "</span>";
  const a = ((-90 + i * 72) * Math.PI) / 180,
    r = 32;
  planet.style.left = 50 + Math.cos(a) * r + "%";
  planet.style.top = 50 + Math.sin(a) * r + "%";
  planet.onclick = () => {
    setView(i);
    $("#inside").scrollIntoView();
    tab.focus({ preventScroll: true });
  };
  $("#planets").append(planet);
});
all("[data-icon]").forEach((n) => (n.innerHTML = icon(n.dataset.icon)));
setView(0);
let second = false;
all("[data-scene]").forEach(
  (btn) =>
    (btn.onclick = () => {
      second = !second;
      $(".second").style.backgroundImage = "url(empire.webp)";
      $(".hero").classList.toggle("other", second);
      $("#index").textContent = second ? "02" : "01";
      $("#painting").textContent = second
        ? "The Consummation of Empire"
        : "The Embarkation of the Queen of Sheba";
      $("#artist").textContent = second
        ? "Thomas Cole, 1836"
        : "Claude Lorrain, 1648";
    }),
);
$(".install-note a").onclick = $(".version").onclick = () => {
  $("#beta").open = true;
};
const media = $("#media"),
  video = $("video"),
  large = $("#large");
all("[data-play]").forEach(
  (btn) =>
    (btn.onclick = () => {
      large.hidden = true;
      video.hidden = false;
      media.showModal();
      video.currentTime = Number(btn.dataset.play);
      video.play().catch(() => {
        video.controls = true;
      });
    }),
);
$("#enlarge").onclick = () => {
  video.hidden = true;
  large.hidden = false;
  large.src = $("#screen").src;
  large.alt = $("#screen").alt;
  media.showModal();
};
media.onclose = () => video.pause();
$("#credits").onclick = () => $("#info").showModal();
all("dialog").forEach((d) => {
  d.querySelector(".close").onclick = () => d.close();
  d.onclick = (e) => {
    const b = d.getBoundingClientRect();
    if (
      e.target === d &&
      (e.clientX < b.left ||
        e.clientX > b.right ||
        e.clientY < b.top ||
        e.clientY > b.bottom)
    )
      d.close();
  };
});
