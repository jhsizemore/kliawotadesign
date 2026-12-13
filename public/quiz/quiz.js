"use strict";

const questions = [
  {
    category: "Baby",
    prompt: "A newborn baby is assessed on five criteria — appearance, pulse, grimace, activity and respiration. What’s the five-letter surname of the doctor who devised this scoring system?",
    answer: "Apgar",
    note: "Dr Virginia Apgar gave the score its name. The first letters of those five checks spell it out.",
    source: "https://medlineplus.gov/ency/article/003402.htm"
  },
  {
    category: "Geography",
    prompt: "Take the four-letter name of a West African country, split it in half and swap the halves. You now have a South American capital. Name both.",
    answer: "Mali and Lima",
    note: "MA–LI becomes LI–MA, the capital of Peru. Both names earn the point.",
    source: "https://scrabble.org.nz/wp-content/uploads/2022/06/Spring-2018.pdf#page=42"
  },
  {
    category: "Entertainment",
    prompt: "Cate Blanchett won an Academy Award for portraying the woman who holds the record for the most Best Actress Oscars. Who was she portraying?",
    answer: "Katharine Hepburn",
    note: "Hepburn won Best Actress four times. Blanchett won Best Supporting Actress for playing her in The Aviator.",
    source: "https://www.latimes.com/entertainment-arts/awards/story/2025-02-24/20-years-2005-supporting-actress-cate-blanchett"
  },
  {
    category: "Current affairs",
    prompt: "Tina and Milo, two cartoon stoats, were the official mascots of the 2026 Winter Olympic and Paralympic Games. Which two Italian places gave them their names?",
    answer: "Cortina and Milan",
    note: "Tina comes from Cortina d’Ampezzo and Milo from Milano. Accept the short or full names for both.",
    source: "https://www.olympics.com/ioc/news/milano-cortina-2026-unveils-mascots-tina-and-milo-ioc"
  },
  {
    category: "Science",
    prompt: "Which part of the human body takes its name from the Latin for “little doll”, because of the tiny reflection of yourself you can see in someone else’s?",
    answer: "The pupil",
    note: "The tiny figure you see when you look into someone’s eye inspired the Latin name pupilla.",
    source: "https://blog.oup.com/2007/01/cheek_by_jowl_o/"
  },
  {
    category: "Christmas",
    prompt: "According to the Christmas carol, on what date did Good King Wenceslas look out?",
    answer: "26 December",
    note: "The Feast of Stephen falls on 26 December. Boxing Day also earns the point.",
    source: "https://www.classicfm.com/discover-music/real-story-good-king-wenceslas-carol/"
  },
  {
    category: "Vanuatu",
    prompt: "In August 2026, Vanuatu welcomed 11,106 international visitors by air. That same month, four cruise ships visited Vanuatu. How many day visitors did those four ships bring between them?",
    target: 11820,
    answer: "11,820",
    note: "That’s 714 more visitors than all the international flights combined. Closest wins, on either side.",
    source: "https://vbos.gov.vu/images/Public_Documents/Statistics_by_Topic/Economics/Tourism/2026/IVA_Aug_2026/IVA_Aug_2026.pdf"
  },
  {
    category: "2027",
    prompt: "In May 2027, Australia will celebrate 100 years since its Federal Parliament first sat in Canberra. In which city had it sat for the preceding 26 years?",
    answer: "Melbourne",
    note: "Parliament first met in Melbourne on 9 May 1901. It moved to Canberra exactly 26 years later.",
    source: "https://www.aph.gov.au/Senate/briefs/brief02"
  },
  {
    category: "Music",
    prompt: "According to her 1973 hit, Tina Turner’s hometown had a speed limit of 25 miles an hour and prohibited motorcycles. What was the town called?",
    answer: "Nutbush, Tennessee",
    note: "Nutbush earns the point. The dance to Nutbush City Limits came from the New South Wales education department.",
    song: "tFMXV2xqW8o",
    source: "https://www.abc.net.au/news/2024-05-24/nutbush-city-limits-australian-dance-phenomenon/103885276"
  },
  {
    category: "Space",
    prompt: "In 1968, Apollo 8 gave us the famous photograph Earthrise. Which space mission gave us Earthset in April 2026?",
    answer: "Artemis II",
    note: "The crew photographed Earth disappearing behind the Moon on 6 April 2026. Artemis 2 is also correct.",
    photo: "earthset.jpg",
    source: "https://www.nasa.gov/image-article/earthset/"
  }
];

const $ = id => document.getElementById(id);
const dialog = document.querySelector("dialog");
const key = "port-vila-christmas-2026.v1";
const last = questions.length - 1;
const closest = questions.findIndex(question => question.target);
const format = new Intl.NumberFormat("en-AU");

function freshGame(names = []) {
  return {
    page: "home",
    index: 0,
    started: false,
    marking: false,
    revealed: questions.map(() => false),
    teams: names.map(name => ({ name, points: questions.map(() => false), guess: null }))
  };
}

function loadGame() {
  try {
    const game = JSON.parse(localStorage.getItem(key));
    if (game && game.revealed.length === questions.length && questions[game.index] &&
        ["play", "home", "finish"].includes(game.page) &&
        game.teams.every(team => typeof team.name === "string" && team.points.length === questions.length)) {
      return game;
    }
  } catch {
    // A clean game is still playable when browser storage is unavailable.
  }
  return freshGame();
}

let game = loadGame();

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(game));
  } catch {
    // Keep playing in memory in private browsers that block storage.
  }
}

function button(label, action, className = "primary") {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = label;
  control.className = className;
  control.onclick = action;
  return control;
}

function message(text) {
  const line = document.createElement("p");
  line.textContent = text;
  return line;
}

function panel(title, ...content) {
  $("panelTitle").textContent = title;
  $("panel").replaceChildren(...content);
  if (!dialog.open) dialog.showModal();
}

function showRules() {
  panel("How to play",
    message("Play together on one screen. Write down your answers on paper. Each of the ten questions is worth one point."),
    message("Reveal each answer as you go, or choose Next to save the answers for a marking round at the end."),
    message("Add teams before you start to track scores here. Tap each correct team after the reveal. For Vanuatu, enter everyone’s guesses and the closest teams score automatically."),
    message("Use the arrow keys to move between questions and Space to show or hide an answer. Tap the progress bar to jump to a question."),
    button("Got it", () => dialog.close())
  );
}

function editTeams() {
  const form = document.createElement("form");
  const fields = document.createElement("div");
  const error = message("");
  error.setAttribute("role", "alert");
  const add = name => {
    const row = document.createElement("div");
    row.className = "field";
    const input = document.createElement("input");
    input.placeholder = "Team or player name";
    input.setAttribute("aria-label", input.placeholder);
    input.maxLength = 32;
    input.value = name;
    input.autocomplete = "off";
    const remove = button("×", () => row.remove(), "remove");
    remove.setAttribute("aria-label", "Remove team");
    row.append(input, remove);
    fields.append(row);
    if (dialog.open) input.focus();
  };
  const names = game.teams.length ? game.teams.map(team => team.name) : ["", ""];
  names.forEach(add);
  const submit = button("Save teams", null);
  submit.type = "submit";
  form.append(message("Enter a name for each team or player. Leave all rows blank to score on paper."),
    fields, button("+ Add another", () => add(""), "text-button"), error, submit);
  form.onsubmit = event => {
    event.preventDefault();
    const names = [...fields.querySelectorAll("input")].map(input => input.value.trim()).filter(Boolean);
    if (new Set(names.map(name => name.toLowerCase())).size !== names.length) {
      error.textContent = "Use a different name for each team.";
      return;
    }
    game = freshGame(names);
    dialog.close();
    render();
  };
  panel("Teams", form);
  fields.querySelector("input").focus();
}

function editEstimates() {
  const form = document.createElement("form");
  form.append(message("Enter each team’s guess in day visitors. Equal distances share first place. Leave all blanks to score manually."));
  const inputs = game.teams.map((team, i) => {
    const line = document.createElement("div");
    line.className = "field";
    const label = document.createElement("label");
    label.textContent = team.name;
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.id = label.htmlFor = "guess-" + i;
    input.pattern = "[0-9]{1,12}|[0-9]{1,3}(,[0-9]{3}){1,3}";
    input.title = "Use a whole number, for example 12,345.";
    input.value = team.guess ?? "";
    line.append(label, input);
    form.append(line);
    return input;
  });
  const submit = button("Save guesses", null);
  submit.type = "submit";
  form.append(submit);
  form.onsubmit = event => {
    event.preventDefault();
    const guesses = inputs.map(input => input.value ? Number(input.value.replaceAll(",", "")) : null);
    if (guesses.some((value, i) => value !== game.teams[i].guess)) {
      game.teams.forEach((team, i) => {
        team.guess = guesses[i];
        team.points[closest] = false;
      });
    }
    dialog.close();
    render();
  };
  panel("Closest wins", form);
  inputs[0].focus();
}

function distance(team) {
  return team.guess === null ? Infinity : Math.abs(questions[closest].target - team.guess);
}

function hasGuesses() {
  return game.teams.some(team => team.guess !== null);
}

function scoreEstimates() {
  if (!game.revealed[closest] || !hasGuesses()) return;
  const best = Math.min(...game.teams.map(distance));
  for (const team of game.teams) team.points[closest] = distance(team) === best;
}

function renderPoints() {
  const index = game.index;
  const automatic = index === closest && hasGuesses();
  $("estimates").hidden = !game.teams.length || index !== closest;
  $("estimates").textContent = automatic ? "Edit guesses" : "Enter guesses";
  $("points").hidden = !game.teams.length || !game.revealed[index];
  $("awards").replaceChildren();
  if ($("points").hidden) return;
  $("markHelp").textContent = automatic ? "Closest guess wins · ties earn a point each" : "Tap each correct team to award a point.";
  for (const team of game.teams) {
    const control = button("", () => {
      team.points[index] = !team.points[index];
      update();
      save();
    }, "chip");
    function update() {
      const marked = team.points[index];
      let label = team.name;
      if (automatic) {
        label += team.guess === null ? " · no guess" : " · " + format.format(team.guess);
        control.disabled = true;
        control.classList.toggle("winner", marked);
      } else {
        control.setAttribute("aria-pressed", String(marked));
      }
      control.textContent = label + (marked ? "  ✓ +1" : "");
    }
    update();
    $("awards").append(control);
  }
}

function ranking(list) {
  const sorted = game.teams.map(team => ({
    name: team.name,
    score: team.points.filter(Boolean).length
  })).sort((a, b) => b.score - a.score);
  list.replaceChildren();
  let rank = 1;
  sorted.forEach((team, index) => {
    if (index && team.score !== sorted[index - 1].score) rank = index + 1;
    const item = document.createElement("li");
    if (rank === 1) item.className = "leading";
    item.append(message(rank), message(team.name), message(team.score + " / 10"));
    list.append(item);
  });
}

function showScores() {
  const list = document.createElement("ol");
  list.className = "ranking";
  ranking(list);
  panel("Scores", list, button("Back to quiz", () => dialog.close()));
}

function openMedia() {
  const question = questions[game.index];
  const link = document.createElement("a");
  link.target = "_blank";
  link.rel = "noopener";
  dialog.classList.add("wide");
  if (question.song) {
    const player = document.createElement("iframe");
    player.title = "Nutbush City Limits — Ike & Tina Turner";
    player.src = "https://www.youtube-nocookie.com/embed/" + question.song + "?autoplay=1&playsinline=1";
    player.allow = "autoplay; encrypted-media; fullscreen";
    player.className = "media";
    link.href = "https://www.youtube.com/watch?v=" + question.song;
    link.textContent = "Open on YouTube ↗";
    panel("Nutbush City Limits", player, link);
  } else {
    const photo = $("photo").querySelector("img").cloneNode();
    photo.className = "media";
    link.href = question.source;
    link.textContent = "NASA · 6 April 2026 ↗";
    panel("Earthset", photo, link);
  }
}

function confirmReset() {
  panel("New quiz?", message("Reset all points, guesses and reveals? You can edit the team names before you start."),
    button("Reset quiz", () => {
      game = freshGame(game.teams.map(team => team.name));
      dialog.close();
      render();
    }),
    button("Cancel", () => dialog.close(), "text-button")
  );
}

function goTo(index) {
  game.started = true;
  if (index > last) {
    game.page = "finish";
  } else if (index < 0) {
    game.page = "home";
  } else {
    game.index = index;
    game.page = "play";
    if (game.marking) game.revealed[index] = true;
  }
  render();
  window.scrollTo(0, 0);
  const target = { play: "prompt", home: "start", finish: "endTitle" };
  $(target[game.page]).focus({ preventScroll: true });
}

function reveal() {
  game.revealed[game.index] = !game.revealed[game.index];
  render();
}

function renderQuestion() {
  const index = game.index;
  const question = questions[index];
  const shown = game.revealed[index];
  document.body.toggleAttribute("data-photo", shown && Boolean(question.photo));
  $("game").classList.toggle("revealed", shown);
  for (const [i, step] of [...$("steps").children].entries()) {
    step.classList.toggle("seen", game.revealed[i]);
    if (index === i) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  }
  $("category").textContent = (index + 1) + " / 10  ·  " + question.category + (question.target ? "  ·  Closest wins" : "");
  $("prompt").textContent = question.prompt;
  $("answer").hidden = !shown;
  $("solution").textContent = shown ? question.answer : "";
  $("note").textContent = shown ? question.note : "";
  $("source").href = shown ? question.source : "";
  $("music").hidden = !shown || !question.song;
  $("photo").hidden = !shown || !question.photo;
  $("prev").setAttribute("aria-label", index ? "Previous question" : "Quiz home");
  $("reveal").textContent = shown ? "Hide answer" : "Reveal answer";
  $("next").querySelector("span").textContent = index === last ? "Finish" : "Next";
  $("reveal").className = shown ? "secondary" : "primary";
  $("next").className = shown ? "primary" : "secondary";
  renderPoints();
}

function renderResults() {
  const complete = game.revealed.every(Boolean);
  $("endStatus").textContent = complete ? "Christmas Quiz  ·  2026" : "10 questions  ·  10 points";
  $("endTitle").textContent = complete ? (game.teams.length ? "Final scores" : "Merry Christmas!") : "Pens down!";
  $("endNote").textContent = complete ? "That’s all ten. Thanks for playing!" : "Ready to go through the answers?";
  $("review").querySelector("span").textContent = complete ? "Review answers" : "Start marking";
  $("finalScores").hidden = !complete || !game.teams.length;
  $("restart").textContent = complete ? "Play again" : "Back to quiz";
  if (complete) ranking($("finalScores"));
}

function render() {
  const home = game.page === "home";
  document.body.dataset.page = game.page;
  document.body.removeAttribute("data-photo");
  $("welcome").hidden = !home;
  $("home").hidden = home;
  $("scores").hidden = !game.teams.length || game.page !== "play";
  $("game").hidden = game.page !== "play";
  $("results").hidden = game.page !== "finish";
  $("start").querySelector("span").textContent = game.started ? "Resume quiz" : "Start quiz";
  const teamLabel = game.teams.length ? "Teams (" + game.teams.length + ")" : "Add teams";
  $("teams").querySelector("span").textContent = game.started ? "Start over" : teamLabel;
  $("teams").querySelector("svg").style.display = game.started ? "none" : "";
  scoreEstimates();
  if (game.page === "play") renderQuestion();
  if (game.page === "finish") renderResults();
  save();
}

questions.forEach((question, index) => {
  const control = button("", () => goTo(index), "");
  const label = "Question " + (index + 1) + " · " + question.category;
  control.title = label;
  control.setAttribute("aria-label", label);
  $("steps").append(control);
});
$("start").onclick = () => goTo(game.index);
$("teams").onclick = () => game.started ? confirmReset() : editTeams();
$("scores").onclick = showScores;
$("rules").onclick = showRules;
$("photo").onclick = $("music").onclick = openMedia;
$("home").onclick = () => goTo(-1);
$("next").onclick = () => goTo(game.index + 1);
$("prev").onclick = () => goTo(game.index - 1);
$("estimates").onclick = editEstimates;
$("reveal").onclick = reveal;
$("review").onclick = () => {
  game.marking = true;
  goTo(0);
};
$("restart").onclick = () => game.revealed.every(Boolean) ? confirmReset() : goTo(last);
$("close").onclick = () => dialog.close();
dialog.onclose = () => {
  $("panel").replaceChildren();
  dialog.classList.remove("wide");
};

if (document.fullscreenEnabled) {
  $("fullscreen").hidden = false;
  $("fullscreen").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      panel("Full screen", message("Your browser blocked full screen. You can keep playing in this window."));
    }
  };
  document.onfullscreenchange = () => {
    const active = Boolean(document.fullscreenElement);
    const label = active ? "Exit full screen" : "Full screen";
    $("fullscreen").title = label;
    $("fullscreen").setAttribute("aria-label", label);
    $("fullscreen").querySelector("use").setAttribute("href", active ? "#shrink" : "#expand");
  };
}

document.addEventListener("keydown", event => {
  if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || game.page !== "play") return;
  if (event.key === "ArrowRight") goTo(game.index + 1);
  else if (event.key === "ArrowLeft") goTo(game.index - 1);
  else if (event.key === " " && !event.target.closest("button, a")) reveal();
  else return;
  event.preventDefault();
});
render();
