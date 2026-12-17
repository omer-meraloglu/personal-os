const $ = (s) => document.querySelector(s);
const all = (s) => document.querySelectorAll(s);
const icons = {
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
    8.6,
    "Drag notes and terminals across a shared canvas, or tile them in one click. Each workspace remembers its layout when you return.",
    "A note and a shell tiled over the painted harbor",
  ],
  [
    "Terminal",
    "output",
    3,
    "Run zsh or Bash locally. Open a second session with ⌘T, or launch an installed coding CLI after confirming its directory.",
    "A local shell printing Hello, Personal OS",
  ],
  [
    "Agents",
    "orbit",
    18.85,
    "Explore six departments in the 32-agent demo. Select a node to inspect its assignment, status and recorded activity.",
    "The simulated team arranged around the center of Orbit",
  ],
  [
    "Replay",
    "failure",
    27.2,
    "Step through a recorded run and jump directly to a failed check, approval request or completion. This example uses the demo timeline.",
    "A simulated accessibility check selected in the activity timeline",
  ],
  [
    "Usage",
    "usage",
    37.8,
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
    r = [30, 32, 29, 29, 32][i];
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
// Instrument dial. All decoration lives below the keyboard-accessible controls.
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const dot = (x, y, r, fill = "#ffe6b9") =>
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  r +
  '" fill="' +
  fill +
  '" stroke="none"/>';
const stars = range(84, (i) =>
  dot(
    Math.sin(i * 77.3) * (45 + i * 2.5),
    Math.cos(i * 77.3) * (45 + i * 2.5),
    i % 7 === 0 ? 1.65 : 0.75,
  ),
);
const sparkle =
  '<path d="M0 -9Q1 -1 8 0Q1 1 0 9Q-1 1 -8 0Q-1 -1 0 -9" fill="#ffedc6" stroke="none"/>';
$("#dial").innerHTML =
  '<g fill="none" stroke="#ffe4b5" stroke-width=".8">' +
  '<g opacity=".55">' +
  [66, 86, 119, 175, 219, 258, 268]
    .map(
      (r, i) =>
        '<circle r="' +
        r +
        '" stroke-dasharray="' +
        (i === 1 || i === 4 ? "1 5" : "none") +
        '"/>',
    )
    .join("") +
  "</g>" +
  '<g class="spin">' +
  range(
    180,
    (i) =>
      '<path opacity="' +
      (i % 5 === 0 ? 0.85 : 0.45) +
      '" transform="rotate(' +
      i * 2 +
      ')" d="M0 -258v' +
      (i % 15 === 0 ? 17 : i % 5 === 0 ? 10 : 4) +
      '"/>',
  ) +
  range(
    12,
    (i) =>
      '<g transform="rotate(' +
      i * 30 +
      ') translate(0 -268)">' +
      (i % 3 === 0 ? sparkle : dot(0, 0, 2.4)) +
      "</g>",
  ) +
  "</g>" +
  '<g opacity=".38">' +
  range(
    5,
    (i) =>
      '<ellipse rx="232" ry="87" transform="rotate(' + (i * 36 + 18) + ')"/>',
  ) +
  "</g>" +
  '<g class="drift">' +
  range(
    3,
    (i) =>
      '<g transform="rotate(' +
      (i * 120 + 11) +
      ') translate(0 -119)">' +
      sparkle +
      "</g>",
  ) +
  stars +
  "</g>" +
  '<g opacity=".8">' +
  range(
    5,
    (i) =>
      '<g transform="rotate(' +
      i * 72 +
      ')"><path stroke-dasharray="2 5" d="M0 -64V-152"/>' +
      dot(0, -119, 2.5) +
      "</g>",
  ) +
  "</g></g>";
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
$(".version").onclick = () => {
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
