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
