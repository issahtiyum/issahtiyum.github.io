// The microwave in the hero. It follows the rules of the Logisim circuit:
// it counts only while running with the door shut, heat stops the moment the
// door opens, and the buzzer sounds only if it was running when time ran out.

const $ = (id) => document.getElementById(id);

const SEGMENTS = {
  a: "10,8 15,3 41,3 46,8 41,13 15,13",
  b: "48,10 53,15 53,43 48,48 43,43 43,15",
  c: "48,52 53,57 53,85 48,90 43,85 43,57",
  d: "10,92 15,87 41,87 46,92 41,97 15,97",
  e: "8,52 13,57 13,85 8,90 3,85 3,57",
  f: "8,10 13,15 13,43 8,48 3,43 3,15",
  g: "10,50 15,45 41,45 46,50 41,55 15,55",
};

// Which segments light up for each digit, 0 to 9
const DIGITS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];

const NOTES = {
  ready: $("note").textContent,
  cooking: "Cooking. Try opening the door.",
  bugArmed: "Bug on. Watch what happens at 01:00.",
  paused: "Door open, so the heat is off and the timer waits.",
  skipped: "01:00 jumped straight to 00:58. For an instant the circuit thought it had reached zero, and the clock counted that blip as a second.",
  done: "Time’s up. Any button stops the buzzer.",
  noTime: "Set a time first.",
};

const state = { seconds: 63, running: false, doorOpen: false, buzzing: false, bug: false };
let timer = null;

function buildDisplay() {
  const digit = `<svg class="digit" viewBox="0 0 56 100" aria-hidden="true"><g transform="translate(4 0) skewX(-4)">${
    Object.entries(SEGMENTS).map(([name, points]) => `<polygon data-seg="${name}" points="${points}"/>`).join("")
  }</g></svg>`;
  $("display").innerHTML = digit + digit + `<span class="colon" aria-hidden="true"><i></i><i></i></span>` + digit + digit;
}

function clockText() {
  const minutes = String(Math.floor(state.seconds / 60)).padStart(2, "0");
  const seconds = String(state.seconds % 60).padStart(2, "0");
  return minutes + ":" + seconds;
}

function render() {
  const text = clockText();
  const numbers = text.replace(":", "");
  document.querySelectorAll(".digit").forEach((svg, i) => {
    const lit = DIGITS[numbers[i]];
    svg.querySelectorAll("polygon").forEach((p) => p.classList.toggle("on", lit.includes(p.dataset.seg)));
  });
  $("display").setAttribute("aria-label", "Time left " + text);

  const heating = state.running && !state.doorOpen;
  $("oven").classList.toggle("heating", heating);
  $("oven").classList.toggle("open", state.doorOpen);
  $("lamp-heat").classList.toggle("on", heating);
  $("lamp-buzzer").classList.toggle("on", state.buzzing);
  $("door").textContent = state.doorOpen ? "Close door" : "Open door";
  $("door").setAttribute("aria-pressed", String(state.doorOpen));
}

function say(note) {
  $("note").textContent = NOTES[note];
}

function tick() {
  // The old fault: when the minutes reached zero, the "is it zero?" signal
  // blipped and the counter took off a second it shouldn't have.
  const blip = state.bug && (state.seconds === 60 || state.seconds === 600);
  state.seconds -= blip ? 2 : 1;
  if (blip && state.seconds < 60) say("skipped");

  if (state.seconds === 0) {
    state.running = false;
    state.buzzing = true;
    say("done");
  }
  update();
}

// Start or stop the clock to match the state, then redraw
function update() {
  const counting = state.running && !state.doorOpen;
  if (counting && !timer) timer = setInterval(tick, 1000);
  if (!counting && timer) {
    clearInterval(timer);
    timer = null;
  }
  render();
}

function press(action) {
  return () => {
    state.buzzing = false;
    action();
    update();
  };
}

const cookingNote = () => (state.bug && state.seconds >= 60 ? "bugArmed" : "cooking");

function toggleDoor() {
  state.doorOpen = !state.doorOpen;
  if (state.running) say(state.doorOpen ? "paused" : cookingNote());
}

$("add-min").addEventListener("click", press(() => {
  if (!state.running) state.seconds = (state.seconds + 60) % 3600;
}));

$("add-sec").addEventListener("click", press(() => {
  if (!state.running) state.seconds = (state.seconds + 10) % 3600;
}));

$("clear").addEventListener("click", press(() => {
  state.running = false;
  state.seconds = 0;
  say("ready");
}));

$("start").addEventListener("click", press(() => {
  if (state.running) return;
  if (state.seconds === 0) return say("noTime");
  state.running = true;
  say(state.doorOpen ? "paused" : cookingNote());
}));

$("door").addEventListener("click", press(toggleDoor));
$("door-area").addEventListener("click", press(toggleDoor));

// Flipping the bug switch loads 01:03, so 01:00 is only a few seconds away
$("bug").addEventListener("change", press(() => {
  state.bug = $("bug").checked;
  state.running = false;
  state.seconds = 63;
  $("note").textContent = state.bug ? "Bug on. Press Start and watch what happens at 01:00." : NOTES.ready;
}));

buildDisplay();
render();

// The closing line. Every other letter comes from above and the rest from
// below, starting at both ends, so the two sides meet in the middle.
function splitClosingLine() {
  const line = $("closing");
  const text = line.textContent;
  const total = text.replaceAll(" ", "").length;
  let i = 0;

  const words = text.split(" ").map((word) => {
    const letters = [...word].map((letter) => {
      const wait = Math.min(i, total - 1 - i) * 45;
      const from = i % 2 ? "-110%" : "110%";
      i += 1;
      return `<span class="letter" style="--from:${from};--wait:${wait}ms">${letter}</span>`;
    });
    return `<span class="word">${letters.join("")}</span>`;
  });

  // Screen readers get the plain sentence instead of single letters
  line.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true">${words.join(" ")}</span>`;

  // Play when it scrolls into view, and reset once it has fully left
  new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio >= 0.6) line.classList.add("in");
    if (!entry.isIntersecting) line.classList.remove("in");
  }, { threshold: [0, 0.6] }).observe(line);
}

splitClosingLine();

// The logos. The list is copied once so the row can loop without a gap, and
// dragging moves the same animation backwards or forwards.
function startLogos() {
  const box = $("logos");
  const reel = $("reel");
  const toggle = $("logos-toggle");

  const strip = document.createElement("div");
  strip.className = "strip";
  const list = reel.querySelector("ul");
  const copy = list.cloneNode(true);
  copy.setAttribute("aria-hidden", "true");
  reel.append(strip);
  strip.append(list, copy);
  box.classList.add("moving");

  toggle.addEventListener("click", () => {
    toggle.textContent = box.classList.toggle("paused") ? "Play" : "Pause";
  });

  let lastX = 0;
  reel.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    lastX = event.clientX;
    box.classList.add("held");
    reel.setPointerCapture(event.pointerId);
  });
  reel.addEventListener("pointermove", (event) => {
    const [slide] = strip.getAnimations();
    if (!box.classList.contains("held") || !slide) return;
    const loop = slide.effect.getTiming().duration;
    const moved = ((lastX - event.clientX) / list.offsetWidth) * loop;
    // Stay between 0 and one full loop, whichever way it is dragged
    slide.currentTime = (((slide.currentTime + moved) % loop) + loop) % loop;
    lastX = event.clientX;
  });
  for (const end of ["pointerup", "pointercancel"]) {
    reel.addEventListener(end, () => box.classList.remove("held"));
  }
}

startLogos();

// GitHub contributions. A saved copy shows first, then fresh numbers replace it.
// Fresh ones come from a public service that reads the graph on the GitHub
// profile, at most an hour behind. The saved copy is the one a GitHub Action
// puts on the "data" branch, or else the one stored with the site. If nothing
// can be reached the graph stays hidden.
const FRESH = "https://github-contributions-api.jogruber.de/v4/issahtiyum?y=last";
const SAVED = [
  "https://raw.githubusercontent.com/issahtiyum/issahtiyum.github.io/data/contributions.json",
  "contributions.json",
];

async function getJson(url) {
  try {
    const reply = await fetch(url);
    return reply.ok ? await reply.json() : null;
  } catch {
    return null; // Offline or blocked
  }
}

async function loadSaved() {
  for (const url of SAVED) {
    const data = await getJson(url);
    if (data) return data;
  }
  return null;
}

async function loadFresh() {
  const days = (await getJson(FRESH))?.contributions;
  if (!(days?.length > 300)) return null;
  return {
    from: days[0].date,
    to: days.at(-1).date,
    total: days.reduce((sum, day) => sum + day.count, 0),
    counts: days.map((day) => day.count),
    levels: days.map((day) => day.level).join(""),
  };
}

function drawContributions({ from, to, total, counts, levels }) {
  // Dates are days, not moments, so everything stays in UTC
  const show = (date, options) => date.toLocaleDateString("en-GB", { timeZone: "UTC", ...options });
  const full = { day: "numeric", month: "short", year: "numeric" };
  const start = new Date(from);
  const offset = start.getUTCDay();
  const cells = [];
  const months = [];

  const days = counts.map((count, i) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + i);
    const week = Math.floor((i + offset) / 7);
    cells.push(`<i data-day="${i}" data-level="${levels[i]}" style="grid-area:${((i + offset) % 7) + 2}/${week + 2}"></i>`);

    const month = show(date, { month: "long", year: "numeric" });
    if (months.at(-1)?.name !== month) months.push({ name: month, short: show(date, { month: "short" }), week, count: 0 });
    months.at(-1).count += count;
    return { count, date: show(date, full) };
  });

  // Name a month above its first week, if there's room before the next name or the edge
  const weeks = Math.ceil((counts.length + offset) / 7);
  const names = months
    .filter((month, i) => (months[i + 1]?.week ?? weeks) - month.week > 2)
    .map((month) => `<span style="grid-area:1/${month.week + 2}">${month.short}</span>`);
  const weekdays = ["Mon", "Wed", "Fri"].map((name, i) => `<span class="weekday" style="grid-area:${i * 2 + 3}/1">${name}</span>`);

  const grid = $("activity-days");
  const note = $("activity-note");
  const scroll = $("activity-scroll");
  // True the first time, and later unless someone has scrolled back
  const atNewest = scroll.scrollLeft + scroll.clientWidth >= scroll.scrollWidth - 1;
  grid.style.setProperty("--weeks", weeks);
  grid.innerHTML = names.join("") + weekdays.join("") + cells.join("");
  grid.setAttribute("aria-label", `${total} contributions in the last year. ${months.map((m) => `${m.name}: ${m.count}`).join(", ")}.`);
  $("activity-date").textContent = `Up to ${show(new Date(to), full)}`;
  $("activity").hidden = false;

  // Pointing at a day shows its number beside the heading
  grid.onpointerover = (event) => {
    const day = days[event.target.dataset.day];
    note.textContent = day ? `${day.count} on ${day.date}` : "";
  };
  grid.onpointerleave = () => { note.textContent = ""; };

  // Where the year doesn't fit, start at the newest weeks
  if (atNewest) scroll.scrollLeft = scroll.scrollWidth;
}

let shown = null;
loadSaved().then((data) => {
  if (data && !shown) drawContributions((shown = data));
});
loadFresh().then((data) => {
  if (data && !(shown?.to > data.to)) drawContributions((shown = data));
});
