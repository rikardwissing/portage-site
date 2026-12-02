const stage = document.querySelector(".stage");
const panels = Array.from(document.querySelectorAll("[data-panel]"));
const camera = document.querySelector(".chapter-camera");
const chapterTrack = document.querySelector(".chapter-track");
const chapterStops = panels.map(() => {
  const stop = document.createElement("div");
  stop.className = "chapter-stop";
  chapterTrack.append(stop);
  return stop;
});
const aliases = panels.map((panel) => [
  ...panel.querySelectorAll("[data-chapter-alias]"),
]);

// Native fragments and scroll snapping share the same unpainted stops.
// The semantic sections and their original contents stay together in the camera.
function setChapterAnchors(pinned) {
  panels.forEach((panel, index) => {
    const anchor = pinned ? chapterStops[index] : panel;
    const other = pinned ? panel : chapterStops[index];
    other.removeAttribute("id");
    anchor.id = panel.dataset.panel;
    anchor.prepend(...aliases[index]);
  });
}

function chapterAnchor(index) {
  return chapterStops[index].id ? chapterStops[index] : panels[index];
}
const preference = matchMedia("(prefers-reduced-motion: no-preference)");
const mast = document.querySelector(".mast");
const rail = document.querySelector(".chapter-rail");
const chapterLinks = [...rail.querySelectorAll("a")];
const scrollCue = document.querySelector(".scroll-cue");
const cueLabel = scrollCue.querySelector(".cue-label");
const cueLight = scrollCue.querySelector(".cue-light");
const lightButton = document.querySelector(".light-next");
const phone = document.querySelector(".phone-demo");
const phonePages = [...phone.querySelectorAll("[data-phone-feature]")];
const remoteIndex = panels.findIndex(
  (panel) => panel.dataset.panel === "remote",
);
const remoteDemo = panels[remoteIndex].querySelector(".remote-demo");
const watchIndex = panels.findIndex(
  (panel) => panel.dataset.panel === "together",
);
const formatsIndex = panels.findIndex(
  (panel) => panel.dataset.panel === "formats",
);
const formatDisplay = panels[formatsIndex].querySelector(".format-cinema");
const remotePicture = remoteDemo.querySelector(".place-away img");
const remoteCover = remoteDemo.querySelector(".remote-cover");
const routeLabel = remoteDemo.querySelector("[data-route-label]");
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const ease = (value) => value * value * (3 - 2 * value);

const askPrompt = document.querySelector("#ask-prompt");
const mood = document.querySelector("#mood");
const askCaret = askPrompt.querySelector(".ask-caret");
const askQuery = askPrompt.querySelector(".ask-query");
const queryMeasure = askQuery.querySelector(".query-measure");
const askStatus = document.querySelector("#ask-status");
const resultList = document.querySelector("#results");
const tiles = Array.from(resultList.querySelectorAll("[data-library-title]"));
const askIndex = panels.findIndex((panel) => panel.dataset.panel === "ask");
const askPanel = panels[askIndex];

const posterWall = document.querySelector(".poster-wall");
const library = tiles.map((tile) => {
  const slot = document.createElement("div");
  const frame = document.createElement("div");
  const poster = tile.querySelector(".film-poster");
  const caption = tile.querySelector(".pick-caption");
  slot.className = "library-slot";
  slot.dataset.librarySlot = tile.dataset.libraryTitle;
  frame.className = "pick-frame";
  slot.append(poster);
  tile.prepend(frame);
  tile.querySelector(".tile-title").hidden = true;
  return { tile, slot, frame, poster, caption };
});
posterWall.replaceChildren(...library.map(({ slot }) => slot));
const groups = {
  space: [
    [
      "Night Relay",
      "An astronomer listens for a signal in the desert.",
      "Jellyfin",
      6960,
    ],
    [
      "Rings of Saturn",
      "Drift through the rings of a distant planet.",
      "NAS",
      10140,
    ],
    ["Violet Meridian", "A weather probe follows a storm around a planet.", "Emby", 7020],
  ],
  quiet: [
    [
      "The Ferry Home",
      "One last crossing before the island wakes.",
      "Jellyfin",
      7440,
    ],
    [
      "Paper Windows",
      "An afternoon in a bookbinder’s workshop.",
      "Emby",
      6360,
    ],
    [
      "After the Rain",
      "The last tram rolls through a sleeping city.",
      "NAS",
      6120,
    ],
  ],
};
const examples = [
  { prompt: "Something set in space", picks: groups.space },
  { prompt: "A quiet film for tonight", picks: groups.quiet },
];
const askRound = 9000;
const askTypeStart = 540;
const askTypeEnd = 2510;
const typeStops = examples.map(({ prompt }) => {
  const line = document.createElement("span");
  line.textContent = prompt;
  queryMeasure.append(line);
  let end = 0;
  const stops = [...prompt].map(
    (letter, i) => (end += letter === " " ? 2.35 : 0.86 + (i % 4) * 0.1),
  );
  return stops.map((stop) => stop / end);
});
const libraryByTitle = new Map(
  library.map((entry) => [entry.tile.dataset.libraryTitle, entry]),
);
for (const { picks } of examples) {
  picks.forEach(([title, reason, source], rank) => {
    const { tile, caption } = libraryByTitle.get(title);
    tile.setAttribute("data-recommendation", "");
    tile.toggleAttribute("data-top-pick", rank === 0);
    caption.querySelector(".reason").textContent = reason;
    caption.querySelector(".source").textContent = source;
  });
}
let askExample = -1;
let featuredPosters = [];

let selected = groups.space[0];
const pictureFocus = {
  "Night Relay": [0.50, 0.50],
  "Violet Meridian": [0.50, 0.48],
  "The Ferry Home": [0.48, 0.50],
};
let remoteFocus = pictureFocus["Night Relay"];
let remoteSeconds = 1104;
const watchStart = 1542;
const watchDuration = 6000;
const titleArtwork = new Map(
  library.map(({ tile, poster }) => [
    tile.dataset.libraryTitle,
    { poster: poster.getAttribute("src"), still: tile.dataset.filmStillSrc },
  ]),
);
function collectPlayback(...roots) {
  const find = (selector) =>
    roots.flatMap((root) => [...root.querySelectorAll(selector)]);
  return {
    stills: find("img[data-film-still]"),
    titles: find("[data-title]"),
    times: find("[data-time]"),
    meters: find("[data-room-progress]"),
  };
}
const remotePlayback = collectPlayback(remoteDemo);
const watchPlayback = collectPlayback(panels[watchIndex]);
const sourceLabels = document.querySelectorAll(
  '.remote-demo [data-source], [data-phone-feature="remote"] [data-source]',
);

function renderClock(playback, position, duration) {
  const time =
    Math.floor(position / 60) + ":" + String(position % 60).padStart(2, "0");
  for (const display of playback.times)
    if (display.textContent !== time) display.textContent = time;
  for (const meter of playback.meters)
    meter.style.setProperty("--position", (position * 100) / duration + "%");
}

function showMovie(playback, pick) {
  const artwork = titleArtwork.get(pick[0]);
  for (const label of playback.titles) label.textContent = pick[0];
  for (const image of playback.stills) {
    image.src = artwork.still;
    if (image.alt) image.alt = "Still from " + pick[0];
  }
}

function selectTitle(pick) {
  if (pick === selected) return;
  selected = pick;
  remoteSeconds = 0;
  remoteFocus = pictureFocus[pick[0]] || [0.5, 0.16];
  remoteDemo.style.setProperty(
    "--still-position",
    remoteFocus.map((position) => position * 100 + "%").join(" "),
  );
  showMovie(remotePlayback, pick);
  for (const label of sourceLabels) label.textContent = pick[2];
  remoteCover.src = titleArtwork.get(pick[0]).poster;
  remoteCover.alt = pick[0];
  renderClock(remotePlayback, remoteSeconds, pick[3]);
  invalidateGeometry();
}

function resetLibrary() {
  for (const entry of featuredPosters) {
    entry.slot.removeAttribute("data-found");
    entry.slot.removeAttribute("data-lifted");
    entry.slot.removeAttribute("data-top-pick");
    entry.poster.style.removeProperty("transform");
    entry.tile.removeAttribute("data-match");
    if (entry.poster.parentElement !== entry.slot)
      entry.slot.append(entry.poster);
  }
  featuredPosters = [];
}

function measurePicks() {
  for (const entry of featuredPosters) {
    const from = entry.slot.getBoundingClientRect();
    const to = entry.frame.getBoundingClientRect();
    entry.travel = {
      x: to.left - from.left,
      y: to.top - from.top,
      scale: from.width ? to.width / from.width : 1,
    };
  }
}

function layOutPicks(picks) {
  resetLibrary();
  const primary = libraryByTitle.get(picks[0][0]);
  // The central recommendation rises first. Keep the other two on the side
  // nearest their original position on the shelf.
  const sides = picks
    .slice(1)
    .map(([title]) => {
      const entry = libraryByTitle.get(title);
      const { left, top } = entry.slot.getBoundingClientRect();
      return { entry, left, top };
    })
    .sort((a, b) => a.left - b.left || a.top - b.top);
  featuredPosters = [sides[0].entry, primary, sides[1].entry];
  featuredPosters.forEach(({ tile, slot }, column) => {
    tile.setAttribute("data-match", "");
    tile.style.setProperty("--pick-column", column + 1);
    slot.toggleAttribute("data-top-pick", column === 1);
    resultList.append(tile);
  });
  measurePicks();
  selectTitle(picks[0]);
  invalidateGeometry();
}

function liftPicks(progress, focus, captionLight) {
  featuredPosters.forEach(({ slot, frame, poster, caption, travel }, index) => {
    const start = [0.105, 0, 0.19][index];
    const lift = ease(clamp((progress - start) / 0.8));
    slot.toggleAttribute("data-found", focus > 0);
    slot.toggleAttribute("data-lifted", lift > 0);
    // Dock the original image at its final CSS size for a sharp resting cover.
    // On the return flight it follows the same transform back to its shelf slot.
    if (lift === 1) {
      if (poster.parentElement !== frame) {
        poster.style.removeProperty("transform");
        frame.append(poster);
      }
    } else {
      if (poster.parentElement !== slot) slot.append(poster);
      const arc = Math.sin(lift * Math.PI) * Math.min(35, innerHeight * 0.043);
      const dx = travel.x * lift, dy = travel.y * lift - arc;
      const scale = lerp(1, travel.scale, lift);
      poster.style.transform = lift > 0 ? `translate3d(${dx}px, ${dy}px, 0) scale(${scale})` : "none";
    }
    caption.style.setProperty(
      "--caption-light",
      ease(clamp((lift - 0.65) / 0.35)) * captionLight,
    );
  });
}

function setAskPhase(phase) {
  if (askPanel.dataset.askPhase !== phase) {
    askPanel.dataset.askPhase = phase;
    resultList.setAttribute("aria-hidden", String(phase !== "ready"));
  }
  const status =
    phase === "ready"
      ? examples[askExample < 0 ? 0 : askExample].picks
          .map((pick) => pick[0])
          .join(", ")
      : "";
  if (askStatus.textContent !== status) askStatus.textContent = status;
}

function writeQuestion(index, progress) {
  const prompt = examples[index].prompt;
  const next = typeStops[index].findIndex((stop) => stop > progress);
  const typed = next === -1 ? prompt : prompt.slice(0, next);
  if (mood.textContent !== typed) mood.textContent = typed;
}

function seekAsk(time) {
  const index = Math.min(examples.length - 1, Math.floor(time / askRound));
  const beat = time - index * askRound;
  const returns = index < examples.length - 1;
  const rise = clamp((beat - 3060) / 1910);
  const back = returns ? clamp((beat - 7200) / 1600) : 0;
  const focus =
    ease(clamp((beat - 2440) / 1000)) *
    (returns ? 1 - ease(clamp((beat - 7830) / 1120)) : 1);
  const phase =
    returns && beat >= 7060
      ? "retiring"
      : beat < askTypeStart
        ? "empty"
        : beat < askTypeEnd
          ? "typing"
          : beat < 3060
            ? "searching"
            : rise < 1
              ? "revealing"
              : "ready";
  if (index !== askExample) {
    resetLibrary();
    askExample = index;
    askPanel.dataset.askStep = index;
  }
  if (!featuredPosters.length && beat >= 2440)
    layOutPicks(examples[index].picks);
  writeQuestion(index, clamp((beat - askTypeStart) / (askTypeEnd - askTypeStart)));
  const oldInk = returns ? 1 - ease(clamp((beat - 7460) / 1080)) : 1;
  askQuery.style.setProperty("--draft-light", oldInk);
  const caretIn = ease(clamp(beat / 310));
  const caretOut = ease(clamp((beat - askTypeEnd) / 550));
  askQuery.style.setProperty("--caret-light", caretIn * (1 - caretOut));
  const scan = clamp((beat - 2400) / 1180);
  posterWall.style.setProperty(
    "--scan-light",
    Math.sin(Math.PI * scan) ** 2 * 0.31,
  );
  posterWall.style.setProperty("--scan-x", ease(scan) * 102 - 51 + "%");
  posterWall.style.setProperty("--ask-focus", focus);
  const caption = returns ? 1 - ease(clamp((beat - 7060) / 590)) : 1;
  liftPicks(rise * (1 - back), focus, caption);
  setAskPhase(phase);
}

function showStaticAsk() {
  const { prompt, picks } = examples[0];
  layOutPicks(picks);
  for (const { frame, poster } of featuredPosters) frame.append(poster);
  mood.textContent = prompt;
  askExample = 0;
  setAskPhase("ready");
}

const watchDemo = panels[watchIndex].querySelector(".watch-demo");
const watchScreen = watchDemo.querySelector(".watch-screen");
const receiverGlass = [...watchScreen.querySelectorAll(".receiver-glass")];
receiverGlass[1].append(
  ...[...receiverGlass[0].children].map((node) => node.cloneNode(true)),
);
const receivers = receiverGlass.map((glass) => ({
  chat: glass.querySelector("[data-room-chat]"),
  reaction: glass.querySelector(".watch-reaction"),
  suggestion: glass.querySelector(".tv-suggestion"),
  event: glass.querySelector("[data-suggest-event]"),
  count: glass.querySelector("[data-vote-count]"),
  second: glass.querySelector("[data-second-voter]"),
}));
const roomLines = [...watchDemo.querySelectorAll(".room-line")];
const inviteCard = watchDemo.querySelector(".room-invite");
const watchController = watchDemo.querySelector(".watch-controller");
const watchAuthor = watchController.querySelector("[data-watch-author]");
const watchComposer = watchController.querySelector(".cast-compose");
const castHeart = watchController.querySelector(".cast-heart");
const watchDraft = watchComposer.querySelector(".cast-draft span");
const watchPacket = watchDemo.querySelector(".watch-packet");
const packetName = watchPacket.querySelector("b");
const packetMessage = watchPacket.querySelector("span");
const syncStatus = watchDemo.querySelector("[data-sync-status]");
const shelf = watchDemo.querySelector(".next-shelf");
const shelfPick = shelf.querySelector(".next-pick img");
const suggestionFlights = receivers.map(() => {
  const image = shelfPick.cloneNode();
  image.className = "suggestion-flight";
  image.hidden = true;
  image.alt = "";
  watchDemo.append(image);
  return image;
});
const ballot = watchController.querySelector(".next-ballot");
const voteAction = ballot.querySelector("[data-vote-action]");
const watchLength = 38000;
const watchTiming = {
  invite: 6130,
  sendInvite: 6760,
  join: 8560,
  play: 9250,
  closeUp: 12600,
  firstDraft: 14420,
  chat: 16450,
  receive: 17780,
  secondDraft: 18460,
  reply: 19930,
  replyReceived: 21200,
  sendReaction: 22200,
  reaction: 23250,
  shelf: 24800,
  choose: 28250,
  suggest: 30150,
  deliver: 31730,
  ballot: 32500,
  vote: 34700,
};
const watchLines = {
  greeting: "Movie night?",
  invitationReply: "I’m in.",
  message: "I love those hats.",
  reply: "I want one.",
};
let storySignal;
let displayedWatchLines = -1;

function chatLine(sender, message) {
  const bubble = document.createElement("li");
  bubble.dataset.sender = sender.toLowerCase();
  const name = document.createElement("b");
  name.textContent = sender;
  const text = document.createElement("span");
  text.textContent = message;
  bubble.append(name, " ", text);
  return bubble;
}

function typeLine(line, progress) {
  return line.slice(0, Math.floor(clamp(progress) * line.length));
}

function roomMessage(node, line, time, start, duration) {
  const age = time - start;
  const draft = typeLine(line, age / duration);
  if (node.textContent !== draft) node.textContent = draft;
  node.style.opacity = ease(clamp(age / 270));
  node.toggleAttribute("data-typing", age >= 0 && age < duration + 130);
}

function writeInPortage(time) {
  const sam =
    time >= watchTiming.secondDraft - 120 && time < watchTiming.ballot;
  const author = sam ? "Sam" : "Alex";
  const start = sam ? watchTiming.secondDraft : watchTiming.firstDraft;
  const send = sam ? watchTiming.reply : watchTiming.chat;
  const typing = time >= start && time < send;
  const line = sam ? watchLines.reply : watchLines.message;
  const text = typing
    ? typeLine(line, (time - start) / (send - start - 220))
    : "Message";
  const reactionLight =
    ease(clamp((time - watchTiming.replyReceived - 100) / 460)) *
    (1 - ease(clamp((time - watchTiming.reaction) / 420)));
  const press = Math.sin(
    Math.PI * clamp((time - watchTiming.sendReaction + 290) / 450),
  );
  castHeart.style.opacity = reactionLight;
  castHeart.style.scale = 1 - 0.12 * press;
  if (watchAuthor.textContent !== author) watchAuthor.textContent = author;
  if (watchDraft.textContent !== text) watchDraft.textContent = text;
  watchComposer.toggleAttribute("data-writing", typing);
  watchController.style.setProperty(
    "--controller-light",
    ease(clamp((time - watchTiming.closeUp - 120) / 900)),
  );
}

// One selected poster leaves the shelf. It divides into two thumbnails when
// the two receivers come back into view. Their actual frames are the targets.
function deliverSuggestion(progress) {
  const travelling = progress >= 0 && progress < 1;
  for (const image of suggestionFlights) image.hidden = !travelling;
  if (!travelling) return;
  const source = shelfPick.getBoundingClientRect();
  const bounds = watchDemo.getBoundingClientRect();
  const targets = receivers.map(tile => tile.suggestion.querySelector("img").getBoundingClientRect());
  const centre = rect => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
  const ends = targets.map(centre);
  const midX = (ends[0].x + ends[1].x) / 2, midY = (ends[0].y + ends[1].y) / 2;
  const from = centre(source), along = ease(progress), fork = beat(progress, .41, 1);
  const x = lerp(from.x, midX, along);
  const y = lerp(from.y, midY, along) - Math.sin(Math.PI * along) * Math.min(34, bounds.height * .058);
  suggestionFlights.forEach((image, i) => {
    image.hidden = i === 1 && fork === 0;
    const width = source.width * (targets[i].width / source.width) ** along;
    const left = x + (ends[i].x - midX) * fork - bounds.x - width / 2;
    const top = y + (ends[i].y - midY) * fork - bounds.y - width * .75;
    image.style.transform = "translate3d(" + left + "px," + top + "px,0) scale(" + width / 100 + ")";
    image.style.opacity = 1 - beat(progress, .91, 1);
  });
}

function showSuggestion(time) {
  const t = watchTiming;
  const enters = beat(time, t.shelf, t.shelf + 660);
  const returns = beat(time, t.suggest, t.suggest + 880);
  watchDemo.style.setProperty("--shelf-view", enters * (1 - returns));
  shelf.style.setProperty("--choice", beat(time, t.choose, t.choose + 580));
  shelf.toggleAttribute("data-sent", time >= t.suggest);
  watchController.style.setProperty("--composer-light", 1 - beat(time, t.shelf - 100, t.shelf + 380));
  ballot.style.opacity = beat(time, t.ballot - 300, t.ballot + 290);
  const progress = (time - t.suggest) / (t.deliver - t.suggest);
  const cardLight = beat(progress, .55, .97);
  const voted = time >= t.vote;
  const who = voted ? "Alex voted" : "Sam suggests";
  for (const tile of receivers) {
    tile.suggestion.style.setProperty("--card-light", cardLight);
    tile.suggestion.style.setProperty("--suggest-art", beat(progress, .90, 1));
    if (tile.event.textContent !== who) {
      tile.event.textContent = who;
      tile.count.textContent = voted ? "2 votes" : "1 vote";
    }
    tile.second.hidden = !voted;
    tile.suggestion.toggleAttribute("data-voted", voted);
  }
  deliverSuggestion(progress);
  const vote = voted ? "Vote · 2" : "Vote · 1";
  if (voteAction.textContent !== vote) voteAction.textContent = vote;
  ballot.toggleAttribute("data-voted", voted);
  voteAction.style.scale = 1 - .07 * Math.sin(Math.PI * clamp((time - t.vote + 180) / 360));
}

function paintWatchLines(time) {
  const first = time - watchTiming.receive;
  const second = time - watchTiming.replyReceived;
  const count = Number(first >= 0) + Number(second >= 0);
  for (const [i, tile] of receivers.entries()) {
    if (displayedWatchLines !== count) {
      const lines = [];
      if (first >= 0) lines.push(chatLine("Alex", watchLines.message));
      if (second >= 0) lines.push(chatLine("Sam", watchLines.reply));
      tile.chat.replaceChildren(...lines);
    }
    for (const line of tile.chat.children) {
      const older = line.dataset.sender === "alex" && second >= 0;
      const age = line.dataset.sender === "sam" ? second : first;
      line.style.opacity =
        ease(clamp(age / 260)) *
        (older ? lerp(1, 0.62, ease(clamp(second / 420))) : 1);
      line.style.transform = older
        ? "translateY(calc(" +
          (1 - ease(clamp(second / 430))) +
          " * (100% + .34em)))"
        : "";
    }
    paintReaction(
      tile.reaction,
      time - watchTiming.reaction,
      ribbon?.watch.displays[i].h || 158,
    );
  }
  displayedWatchLines = count;
}

function paintReaction(reaction, age, glassHeight) {
  const progress = clamp(age / 3200);
  const rise = 1 - (1 - progress) ** 2;
  const pop = 0.6 + 0.4 * ease(clamp(age / 260));
  const shot = ease(clamp(age / 160)) * (1 - ease(clamp((age - 2300) / 900)));
  reaction.style.opacity = shot;
  reaction.style.transform =
    "translate3d(" +
    Math.sin(progress * Math.PI * 1.35) * 8 +
    "px," +
    -rise * glassHeight * 0.72 +
    "px,0) scale(" +
    pop +
    ")";
}

function seekWatch(progress) {
  const time = progress * watchLength;
  const linked = time >= watchTiming.join;
  const playing = time >= watchTiming.play;
  const phase = linked
    ? "synced"
    : time >= watchTiming.sendInvite
      ? "joining"
      : "messages";
  const status = playing
    ? "In sync"
    : linked
      ? "Sam joined"
      : phase === "joining"
        ? "Invite sent"
        : "Waiting for Sam";
  if (watchDemo.dataset.watchPhase !== phase)
    watchDemo.dataset.watchPhase = phase;
  if (syncStatus.textContent !== status) syncStatus.textContent = status;
  roomMessage(roomLines[0], watchLines.greeting, time, 930, 1680);
  roomMessage(roomLines[1], watchLines.invitationReply, time, 3550, 1310);

  // Hold the two physical devices playing the same frame, then move into the film.
  const pass = ease(clamp((time - watchTiming.sendInvite) / 1410));
  const inviteOpacity =
    ease(clamp((time - watchTiming.invite + 290) / 420)) *
    (1 - ease(clamp((time - watchTiming.join) / 560)));
  inviteCard.style.setProperty("--invite-x", 34 + pass * 32 + "%");
  inviteCard.style.setProperty(
    "--invite-arc",
    -Math.sin(pass * Math.PI) * 13 + "px",
  );
  inviteCard.style.opacity = inviteOpacity;
  inviteCard.style.setProperty("--invite-glow", inviteOpacity * .86);
  watchDemo.style.setProperty(
    "--room-drift",
    ease(clamp(time / watchTiming.join)),
  );
  const reveal = ease(clamp((time - watchTiming.closeUp) / 1660));
  watchDemo.style.setProperty("--room-open", reveal);
  watchDemo.style.setProperty(
    "--rooms-alpha",
    1 - ease(clamp((reveal - 0.52) / 0.48)),
  );
  watchDemo.style.setProperty(
    "--watch-picture",
    ease(clamp((time - watchTiming.join) / 840)),
  );
  watchDemo.style.setProperty(
    "--screen-caption",
    ease(clamp((time - watchTiming.join) / 1000)),
  );
  watchDemo.style.setProperty(
    "--room-cut",
    ease(clamp((time - watchTiming.play) / 780)),
  );
  watchDemo.style.setProperty(
    "--intro-chat",
    1 - ease(clamp((time - watchTiming.join + 220) / 600)),
  );
  writeInPortage(time);
  showSuggestion(time);

  const messages = [
    [
      watchTiming.chat,
      watchTiming.receive,
      "Alex",
      watchLines.message,
      "#7fe6ec",
    ],
    [
      watchTiming.reply,
      watchTiming.replyReceived,
      "Sam",
      watchLines.reply,
      "#c6aaef",
    ],
    [watchTiming.sendReaction, watchTiming.reaction, "Sam", "", "#f399af"],
  ];
  const sending = messages.find(
    ([start, end]) => time >= start && time < end + 260,
  );
  storySignal = undefined;
  if (sending) {
    const [start, end, name, message, colour] = sending;
    storySignal = {
      progress: clamp((time - start) / (end - start)),
      opacity:
        ease(clamp((time - start) / 150)) *
        (1 - ease(clamp((time - end) / 260))),
      heart: !message,
      colour,
    };
    watchPacket.dataset.sender = name.toLowerCase();
    watchPacket.toggleAttribute("data-heart", !message);
    if (packetName.textContent !== name) packetName.textContent = name;
    if (packetMessage.textContent !== message)
      packetMessage.textContent = message;
  }

  paintWatchLines(time);
  const watchSeconds =
    (watchStart + Math.max(0, Math.floor((time - watchTiming.play) / 1000))) %
    watchDuration;
  renderClock(watchPlayback, watchSeconds, watchDuration);
}

function measure(source, container) {
  const rect = source.getBoundingClientRect();
  return {
    x: rect.left - container.left,
    y: rect.top - container.top,
    w: rect.width,
    h: rect.height,
  };
}

const phoneDock = phone.closest(".phone-dock");
const phoneCaption = phoneDock.querySelector("[data-tour-feature]");
const phoneModel = mountPhoneModel(phoneDock);
const phoneCuts = [
  { feature: "start", label: "Ask from Home", duration: 1900, page: "ask" },
  {
    feature: "ask",
    label: "Ask your library",
    duration: 12850,
    offset: 1.9,
    still: "img/ask-results.webp",
  },
  { feature: "player", label: "Landscape playback", duration: 6000 },
  {
    feature: "cast",
    label: "Choose a device",
    duration: 5000,
    page: "player",
    offset: 6,
    still: "img/phone-cast.webp",
  },
  { feature: "together", label: "Watch Together", duration: 7500 },
  { feature: "remote", label: "Remote access", duration: 3900 },
  { feature: "home", label: "Your last Ask", duration: Infinity },
];
let activePhonePage,
  phoneFilm,
  filmRunning = false,
  filmTime = 0;
const staticGlass = phone.querySelector(".phone-still");
phoneDock.querySelector(".phone-next").addEventListener("click", () => {
  const next =
    (phoneCuts.findIndex((cut) => cut.feature === phone.dataset.feature) + 1) %
    phoneCuts.length;
  showPhone(
    phoneCuts.slice(0, next).reduce((time, cut) => time + cut.duration, 0),
  );
});

function showPhone(time) {
  let local = time;
  const cut = phoneCuts.find(({ duration }) => {
    if (local < duration) return true;
    local -= duration;
    return false;
  });
  // Adjacent beats of the same recording share its playback clock.
  const { feature, label, page: media = feature, offset = 0, still } = cut;
  filmTime = local / 1000 + offset;
  if (phone.dataset.feature !== feature) {
    phone.dataset.feature = feature;
    phoneCaption.textContent = label;
  }
  if (!document.documentElement.classList.contains("motion")) {
    const page = phonePages.find((p) => p.dataset.phoneFeature === media);
    staticGlass.src = still || page.poster || page.src;
    staticGlass.alt = label;
    staticGlass.classList.toggle(
      "landscape-page",
      page.classList.contains("landscape-page"),
    );
    staticGlass.hidden = false;
  } else staticGlass.hidden = true;
  if (activePhonePage?.dataset.phoneFeature === media) return;
  if (phoneFilm) phoneFilm.pause();
  filmRunning = false;
  const previous = activePhonePage;
  activePhonePage = phonePages.find(
    (page) => page.dataset.phoneFeature === media,
  );
  for (const page of phonePages) {
    page.classList.toggle("is-previous", page === previous);
    page.classList.toggle("is-shown", page === activePhonePage);
    page.setAttribute("aria-hidden", String(page !== activePhonePage));
  }
  phoneModel.landscape(activePhonePage.classList.contains("landscape-page"));
  phoneFilm =
    activePhonePage instanceof HTMLVideoElement ? activePhonePage : null;
}

const phoneSources = new WeakMap();
function loadPhoneClip(video) {
  if (phoneSources.has(video)) return phoneSources.get(video);
  // A local preview server may not implement byte ranges. These short captures
  // fit in memory and a blob URL gives the decoder the entire seekable movie.
  const source =
    location.protocol === "file:"
      ? Promise.resolve(video.dataset.src)
      : fetch(video.dataset.src)
          .then((response) => {
            if (!response.ok) throw new Error("Missing clip");
            return response.blob();
          })
          .then((blob) => URL.createObjectURL(blob))
          .catch(() => video.dataset.src);
  const loaded = source.then((url) => {
    video.src = url;
    video.load();
  });
  phoneSources.set(video, loaded);
  return loaded;
}

function syncPhonePlayback(visible) {
  if (!phoneFilm) return;
  const video = phoneFilm;
  if (!visible || document.hidden || !preference.matches) {
    if (filmRunning) video.pause();
    filmRunning = false;
    return;
  }
  if (!filmRunning) {
    filmRunning = true;
    loadPhoneClip(video).then(() => {
      if (phoneFilm === video && filmRunning && !document.hidden)
        video.play().catch(() => {
          /* Keep the native poster if playback is unavailable. */
        });
    });
  }
  if (video.readyState >= 2 && video.seekable.length && !video.seeking) {
    const target = Math.min(filmTime, Math.max(0, video.duration - 0.065));
    if (
      Math.abs(video.currentTime - target) > 0.42 &&
      target <= video.seekable.end(video.seekable.length - 1)
    )
      video.currentTime = target;
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) syncPhonePlayback(false);
});

function shine(context, x, y, radius, colour, opacity) {
  const halo = context.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, "#ffffff");
  halo.addColorStop(0.19, colour);
  halo.addColorStop(1, colour + "00");
  context.globalAlpha = opacity;
  context.fillStyle = halo;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const remotePace = { connect: 1000, linked: 2050, send: 2200, arrive: 3920, settle: 5150, finish: 5790 };
let remoteTime = 0;

function tunnelPoint(progress) {
  const { start, end, controls } = ribbon.tunnel;
  const [one, two] = controls;
  const back = 1 - progress;
  const coordinate = (key) =>
    back ** 3 * start[key] +
    3 * back ** 2 * progress * one[key] +
    3 * back * progress ** 2 * two[key] +
    progress ** 3 * end[key];
  const tangent = (key) =>
    back ** 2 * (one[key] - start[key]) +
    2 * back * progress * (two[key] - one[key]) +
    progress ** 2 * (end[key] - two[key]);
  const dx = tangent("x");
  const dy = tangent("y");
  const length = Math.hypot(dx, dy) || 1;
  return {
    x: coordinate("x"),
    y: coordinate("y"),
    nx: -dy / length,
    ny: dx / length,
  };
}

// Start the perimeter at the point where the tunnel physically touches the glass.
function lightFrame(rect, port, firstCorner, radius) {
  const x = rect.x + 0.7,
    y = rect.y + 0.7,
    w = rect.w - 1.4,
    h = rect.h - 1.4;
  const corners = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  const path = new Path2D();
  path.moveTo(clamp(port.x, x, x + w), clamp(port.y, y, y + h));
  for (let i = 0; i < 4; i++) {
    const j = (firstCorner + i) % 4;
    path.arcTo(...corners[j], ...corners[(j + 1) % 4], radius);
  }
  path.closePath();
  return {
    path,
    port,
    length: 2 * (w + h) - (8 - 2 * Math.PI) * radius,
    reach: Math.hypot(w, h),
  };
}

function traceFrame(ctx, frame, progress, colour, power) {
  if (progress <= 0) return;
  const { path, port, length, reach } = frame;
  const ink = ctx.createRadialGradient(
    port.x,
    port.y,
    0,
    port.x,
    port.y,
    reach,
  );
  ink.addColorStop(0, "#e4ffff");
  ink.addColorStop(0.31, colour);
  ink.addColorStop(1, colour + "94");
  ctx.save();
  // Two equal fronts run around the rim from the port and meet opposite it.
  ctx.setLineDash([
    (progress * length) / 2,
    (1 - progress) * length,
    (progress * length) / 2,
    length,
  ]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 7;
  ctx.globalAlpha = power * 0.46;
  ctx.stroke(path);
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.15;
  ctx.globalAlpha = power;
  ctx.stroke(path);
  ctx.restore();
}

// Two apertures open into a single narrow channel. Their widths follow the
// artwork, so the strands grow out of the selected cover and enter the glass.
function tunnelWidth(t) {
  const { sourceRadius, screenRadius } = ribbon.tunnel;
  return 2 + sourceRadius * (1 - ease(clamp(t / .46))) +
    screenRadius * ease(clamp((t - .56) / .44));
}

function drawTunnel(context, opening, now, linked) {
  const { start, end } = ribbon.tunnel;
  const tint = context.createLinearGradient(start.x, start.y, end.x, end.y);
  tint.addColorStop(0, "#83f2d8");
  tint.addColorStop(.42, "#82e4ec");
  tint.addColorStop(.62, "#9ad2fb");
  tint.addColorStop(1, "#a2bfff");
  const edge = opening;
  const rails = [];
  for (let i = 0; i <= 36; i++) {
    const t = edge * i / 36;
    rails.push({ ...tunnelPoint(t), width: tunnelWidth(t) });
  }
  context.save();
  context.lineCap = "round";
  context.strokeStyle = tint;
  // A hint of transmitted light between the rims gives the channel volume.
  context.beginPath();
  for (const [i, p] of rails.entries()) {
    const x = p.x + p.nx * p.width, y = p.y + p.ny * p.width;
    if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
  }
  for (let i = rails.length - 1; i >= 0; i--) {
    const p = rails[i];
    context.lineTo(p.x - p.nx * p.width, p.y - p.ny * p.width);
  }
  context.closePath();
  context.fillStyle = tint;
  context.globalAlpha = .075 * opening;
  context.fill();
  for (const lane of [-1, -.62, -.27, .27, .62, 1]) {
    context.beginPath();
    for (const [i, p] of rails.entries()) {
      const x = p.x + p.nx * p.width * lane, y = p.y + p.ny * p.width * lane;
      if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
    }
    context.lineWidth = Math.abs(lane) === 1 ? 1.12 : .73;
    context.globalAlpha = (.18 + .56 * Math.abs(lane)) * (.45 + .55 * opening);
    context.stroke();
  }
  context.globalAlpha = 1;
  if (linked) {
    // A few short packet trains keep moving after the picture has resolved.
    const clock = now / 2800;
    for (let train = 0; train < 2; train++) {
      for (let bit = 0; bit < 3; bit++) {
        const t = (clock + train * .5 + bit * .023) % 1;
        const p = tunnelPoint(t), lane = train ? -.32 : .32;
        const x = p.x + p.nx * tunnelWidth(t) * lane;
        const y = p.y + p.ny * tunnelWidth(t) * lane;
        const length = (bit === 2 ? 5 : 2.4) * Math.min(1, ribbon.width / 610 + .2);
        context.globalAlpha = (.44 + .21 * bit) * Math.sin(Math.PI * t);
        context.strokeStyle = bit === 2 ? "#e1fbff" : "#91dbed";
        context.lineWidth = 1.7;
        context.beginPath();
        context.moveTo(x - p.ny * length, y + p.nx * length);
        context.lineTo(x, y);
        context.stroke();
      }
    }
  }
  // Narrow seams in the two illuminated frames mark the actual endpoints.
  for (const [t, ink, power] of [[0, "#a5ffdf", opening], [1, "#bedbff", ease(clamp((opening - .87) / .13))]]) {
    const p = tunnelPoint(t), half = tunnelWidth(t);
    const dx = p.nx * half, dy = p.ny * half;
    const seam = context.createLinearGradient(p.x - dx, p.y - dy, p.x + dx, p.y + dy);
    seam.addColorStop(0, ink + "00");
    seam.addColorStop(.33, ink);
    seam.addColorStop(.67, ink);
    seam.addColorStop(1, ink + "00");
    context.globalAlpha = .86 * power;
    context.strokeStyle = seam;
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(p.x - dx, p.y - dy);
    context.lineTo(p.x + dx, p.y + dy);
    context.stroke();
    shine(context, p.x, p.y, t ? 18 : 13, ink, power * .55);
  }
  context.restore();
}

function coverCrop(frame, pictureWidth, pictureHeight, [focusX, focusY]) {
  const scale = Math.max(frame.w / pictureWidth, frame.h / pictureHeight);
  const w = frame.w / scale;
  const h = frame.h / scale;
  return {
    x: (pictureWidth - w) * focusX,
    y: (pictureHeight - h) * focusY,
    w,
    h,
  };
}

function drawFilmTiles(context, elapsed, reception) {
  const { naturalWidth, naturalHeight } = remotePicture;
  if (!naturalWidth || !naturalHeight) return;
  const { source, destination } = ribbon.transfer;
  const homeCrop = coverCrop(source, naturalWidth, naturalHeight, remoteFocus);
  const awayCrop = coverCrop(
    destination,
    naturalWidth,
    naturalHeight,
    remoteFocus,
  );
  const { span } = ribbon.tunnel;
  const columns = 12;
  const rows = 6;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const across = (column + .5) / columns, down = (row + .5) / rows;
      const fromPort = ribbon.compact
        ? .78 * down + .22 * Math.abs(across - .79)
        : .84 * across + .16 * Math.abs(down - .48);
      const delay = fromPort * 960 + (column * 17 + row * 29) % 49;
      const progress = clamp((elapsed - remotePace.send - delay) / 2110);
      if (progress === 0) continue;
      const pinch = ease(clamp(progress / .27));
      const land = ease(clamp((progress - .70) / .30));
      const route = ease(clamp((progress - .2) / .58));
      const wire = tunnelPoint(route);
      const fan = (down * 2 - 1) * tunnelWidth(route) * .85;
      const wireX = wire.x + wire.nx * fan;
      const wireY = wire.y + wire.ny * fan;
      const x = lerp(
        lerp(source.x + source.w * across, wireX, pinch),
        destination.x + destination.w * across,
        land,
      );
      const y = lerp(
        lerp(source.y + source.h * down, wireY, pinch),
        destination.y + destination.h * down,
        land,
      );
      const visible = ease(clamp(progress / .1)) * (1 - reception);
      const encoded = ease(clamp((progress - .17) / .13));
      if (encoded < 1) {
        const chip = clamp(span * .052, 5, 17);
        const w = lerp(Math.max(1, source.w / columns - 1), chip, pinch);
        const h = lerp(Math.max(1, source.h / rows - 1), chip * .78, pinch);
        context.globalAlpha = visible * (1 - encoded);
        context.drawImage(remotePicture,
          homeCrop.x + column * homeCrop.w / columns, homeCrop.y + row * homeCrop.h / rows,
          homeCrop.w / columns, homeCrop.h / rows, x - w / 2, y - h / 2, w, h);
      }
      if (land > 0) {
        // Decode in place. Each sliver reveals its exact final crop, developing
        // away from the receiver's port without bending faces in the still.
        const u = ribbon.compact ? 1 : land, v = ribbon.compact ? land : 1;
        context.globalAlpha = visible * ease(clamp(land / .38));
        context.drawImage(remotePicture,
          awayCrop.x + column * awayCrop.w / columns, awayCrop.y + row * awayCrop.h / rows,
          awayCrop.w * u / columns, awayCrop.h * v / rows,
          destination.x + column * destination.w / columns, destination.y + row * destination.h / rows,
          destination.w * u / columns + .4, destination.h * v / rows + .4);
      }
      if (encoded > 0 && land < 1) {
        // Picture fragments lose their image on the wire and regain it at the player.
        const length = 2.8 + (row + 2 * column) % 5;
        context.globalAlpha = visible * encoded * (1 - land) ** 2 * .83;
        context.strokeStyle = (column + row) % 3 ? "#91e6f4" : "#e4fcff";
        context.lineWidth = 1.1 + (row % 3) * .34;
        context.beginPath();
        context.moveTo(x - wire.ny * length, y + wire.nx * length);
        context.lineTo(x, y);
        context.stroke();
      }
    }
  }
}

function drawRemoteTransfer(context) {
  const elapsed = remoteTime;
  const opening = ease(clamp((elapsed - remotePace.connect) / (remotePace.linked - remotePace.connect)));
  const lift = ease(clamp((elapsed - 400) / 820));
  const dim = ease(clamp((elapsed - 650) / 720));
  const reception = ease(
    clamp(
      (elapsed - remotePace.settle) / (remotePace.finish - remotePace.settle),
    ),
  );
  const phase = elapsed >= remotePace.finish ? "playing" :
    elapsed >= remotePace.arrive ? "assembling" : elapsed >= remotePace.linked ? "sending" :
    elapsed >= remotePace.connect ? "connecting" : "home";
  if (remoteDemo.dataset.remotePhase !== phase) {
    remoteDemo.dataset.remotePhase = phase;
    routeLabel.textContent = phase === "home" ? "Portage" :
      phase === "connecting" ? "Connecting via Tailscale" : "Encrypted via Tailscale";
  }
  remoteDemo.style.setProperty("--reception", reception);
  remoteDemo.style.setProperty(
    "--away-location",
    1 - .5 * opening - .34 * ease(clamp((elapsed - remotePace.linked) / 610)) - .16 * reception,
  );
  remoteDemo.style.setProperty("--pick-lift", lift);
  remoteDemo.style.setProperty("--shelf-dim", dim);
  const sourceLight = ease(clamp((elapsed - 850) / 730));
  const targetLight = ease(clamp((elapsed - remotePace.linked + 150) / 880));
  remoteDemo.style.setProperty("--target-light", targetLight);
  context.save();
  if (opening > 0) drawTunnel(context, opening, performance.now(), elapsed >= remotePace.linked);
  if (elapsed >= remotePace.send && reception < 1)
    drawFilmTiles(context, elapsed, reception);
  const frames = ribbon.transfer;
  traceFrame(
    context,
    frames.cover,
    sourceLight,
    "#7beddc",
    0.9 - reception * 0.13,
  );
  traceFrame(
    context,
    frames.glass,
    targetLight,
    "#94c7ff",
    0.9 - reception * 0.16,
  );
  context.restore();
}

// The sender emits one message. Its light forks towards the two physical displays.
function watchSignalPath(heart) {
  const { watch } = ribbon;
  const start = heart ? watch.reactionButton : watch.composer;
  const ends = watch.displays.map((d) => ({
    x: d.x + d.w * (heart ? 0.88 : 0.26),
    y: d.y + d.h * (heart ? 0.87 : 0.81),
  }));
  const split = {
    x: lerp(start.x, (ends[0].x + ends[1].x) / 2, 0.48),
    y:
      lerp(start.y, (ends[0].y + ends[1].y) / 2, 0.48) -
      (ribbon.compact ? 11 : 19),
  };
  const point = (p, end) => {
    const common = p < 0.43,
      f = common ? p / 0.43 : (p - 0.43) / 0.57;
    const a = common ? start : split,
      b = common ? split : end;
    return {
      x: lerp(a.x, b.x, f),
      y: lerp(a.y, b.y, f) - Math.sin(f * Math.PI) * (common ? 5 : 12),
    };
  };
  return { point, ends };
}

function drawWatchSignal(ctx) {
  watchPacket.hidden = !storySignal;
  if (!storySignal) return;
  const { watch } = ribbon;
  const { progress, colour, heart } = storySignal;
  const { point, ends } = watchSignalPath(heart);
  const head = ease(progress),
    trail = Math.max(0, head - 0.35);
  const brightness = Math.sin(progress * Math.PI);
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  for (const [i, end] of ends.entries()) {
    if (i === 1 && head <= 0.43) continue;
    const from = i === 1 ? Math.max(0.43, trail) : trail;
    const first = point(from, end),
      tip = point(head, end);
    const paint = ctx.createLinearGradient(
      first.x,
      first.y,
      tip.x + 0.01,
      tip.y + 0.01,
    );
    paint.addColorStop(0, colour + "00");
    paint.addColorStop(0.66, colour);
    paint.addColorStop(1, "#fff8ff");
    ctx.beginPath();
    ctx.strokeStyle = paint;
    ctx.globalAlpha = brightness;
    for (let n = 0; n <= 22; n++) {
      const p = point(lerp(from, head, n / 22), end);
      if (!n) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    shine(ctx, tip.x, tip.y, 13, colour, brightness * 0.8);
  }
  ctx.restore();
  const bubble = point(head, ends[0]);
  watchPacket.style.setProperty("--packet-x", bubble.x - watch.originX + "px");
  watchPacket.style.setProperty("--packet-y", bubble.y - watch.originY + "px");
  watchPacket.style.setProperty("--packet-colour", colour);
  watchPacket.style.setProperty(
    "--packet-opacity",
    storySignal.opacity * (1 - ease(clamp((head - 0.28) / 0.16))),
  );
  watchPacket.style.setProperty("--packet-scale", 0.94 + 0.06 * head);
}

const channelLamps = [...formatDisplay.querySelectorAll("[data-channel]")];
const cinemaStart = 1740;
const bassEntry = 5580;
const cinemaEnd = cinemaStart + bassEntry + 2310;
let cinemaSignal;

// The channel lights cross the front, then the surrounds, and finish at the sub.
function cinemaLights(time) {
  const age = time - cinemaStart;
  if (age < 0 || time >= cinemaEnd) return null;
  const frontPosition = beat(age, 310, 2850);
  const front = beat(age, 0, 410) * (1 - beat(age, 2780, 3500));
  const rearPosition = beat(age, 3700, 5100);
  const rear = beat(age, 3500, 3930) * (1 - beat(age, 4940, 5460));
  const lowAge = Math.max(0, age - bassEntry);
  const bass = beat(lowAge, 0, 200) * Math.exp(-lowAge / 940) * (1 - beat(lowAge, 1500, 2310));
  const position = age < 3500 ? frontPosition : rearPosition;
  const frontLamp = (station) => front * Math.max(0, 1 - Math.abs(frontPosition - station) * 2);
  return {
    front, rear, bass,
    pan: (position * 2 - 1) * (age < 3500 ? .91 : .76),
    levels: [frontLamp(0), frontLamp(.5), frontLamp(1), rear * (1 - rearPosition), bass, rear * rearPosition],
  };
}

function stageCinema(time, still = false) {
  formatDisplay.style.setProperty("--exposure", still ? 1 : beat(time, 160, 1540));
  cinemaSignal = cinemaLights(time);
  formatDisplay.style.setProperty("--pan-x", (50 + 47 * (cinemaSignal?.pan || 0)) + "%");
  formatDisplay.style.setProperty("--pass-light", cinemaSignal ? .56 * cinemaSignal.front + .33 * cinemaSignal.rear : 0);
  formatDisplay.style.setProperty("--bass-light", cinemaSignal ? .55 * cinemaSignal.bass : 0);
  channelLamps.forEach((lamp, i) => {
    const power = cinemaSignal ? cinemaSignal.levels[i].toFixed(3) : "0";
    if (lamp.style.getPropertyValue("--power") !== power) lamp.style.setProperty("--power", power);
  });
}

const storyCanvas = document.querySelector(".story-ribbon");
const featureCanvas = document.querySelector(".chapter-effects");
const featureInk = featureCanvas.getContext("2d");
const flightCanvas = document.querySelector(".flight-canvas");
const field = storyCanvas.getContext("2d");
const effects = flightCanvas.getContext("2d");
const durations = {
  welcome: 2400,
  summary: 6500,
  ask: askRound * examples.length,
  remote: 6600,
  together: watchLength,
  formats: Infinity,
  get: Infinity,
};
const elapsed = new Map();
let activeChapter = -1;
let ribbon;
let geometryDirty = true;
let frame = 0;
let lastDraw = 0;
let lastTick;
let lastScroll = window.scrollY;
let stageVisible = true;

// In Movie night the cue follows the last channel light.
const cueTimes = { ...durations, welcome: 0, formats: 10800 };
let lastLanding = -1;

const cueOrbits = new Map();

function labelCue() {
  if (activeChapter < 0 || activeChapter === panels.length - 1) return;
  const opening = activeChapter === 0;
  const text = opening ? "Follow the light" : "Scroll for more";
  cueLabel.textContent = text;
  scrollCue.setAttribute("aria-label", text + ". Continue to " + chapterLinks[activeChapter + 1].textContent);
  if (opening) lightButton.setAttribute("aria-label", scrollCue.getAttribute("aria-label"));
  if (!scrollCue.hidden) measureCue();
}
function measureCue() {
  const orbit = cueOrbits.get(activeChapter);
  if (!orbit || scrollCue.hidden) return;
  const panel = panels[activeChapter].getBoundingClientRect();
  const box = measure(scrollCue, panel);
  Object.assign(orbit, {
    x: chapterOffsets[activeChapter] + box.x + box.w / 2,
    y: box.y + box.h / 2,
    rx: box.w / 2 + 3,
    ry: box.h / 2 - 4,
  });
}
function setScrollCue(ready) {
  const hidden = !ready || activeChapter === panels.length - 1;
  if (scrollCue.hidden === hidden) return;
  scrollCue.hidden = hidden;
  if (!hidden) {
    cueOrbits.set(activeChapter, { since: performance.now() + (activeChapter === 0 ? 900 : 100) });
    measureCue();
  }
}
// The travelling core and the words are two parts of one link. Hold the core
// under a finger until release, even if it was crossing the frame when tapped.
let heldLight = null;
let launchLight = null;
let paintedLight = null;
cueLight.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0 || !paintedLight) return;
  heldLight = { ...paintedLight, pointer: event.pointerId };
});
for (const type of ["pointerup", "pointercancel"]) {
  window.addEventListener(type, (event) => {
    if (heldLight?.pointer === event.pointerId) heldLight = null;
  });
}

function invalidateGeometry() {
  geometryDirty = true;
  requestDraw();
}

function showChapterTime(name, time) {
  if (name === "welcome") {
    panels[0].style.setProperty("--rim-glow", 1 - ease(clamp((time - 650) / 950)));
  } else if (name === "ask") {
    seekAsk(time);
  } else if (name === "remote") {
    remoteTime = time;
    renderClock(remotePlayback, remoteSeconds + Math.floor(Math.max(0, time - remotePace.arrive) / 1000), selected[3]);
  } else if (name === "together") {
    seekWatch(time / durations.together);
  } else if (name === "formats") {
    stageCinema(time);
  } else if (name === "summary") {
    if (ribbon?.marks) lightFeatureRow(time);
  } else if (name === "get") {
    showPhone(time);
  }
}

function measureStage() {
  const pinned = document.documentElement.classList.contains("motion");
  const width = document.documentElement.clientWidth;
  const height = pinned ? camera.clientHeight : window.innerHeight;
  const boxes = panels.map((panel) => panel.getBoundingClientRect());
  if (pinned) {
    boxes.forEach((box, index) => {
      const size = box.height + "px";
      if (chapterStops[index].style.height !== size)
        chapterStops[index].style.height = size;
    });
  }
  const anchors = pinned
    ? chapterStops.map((stop) => stop.getBoundingClientRect())
    : boxes;
  const scroll = window.scrollY;
  const get = (index, selector) =>
    measure(panels[index].querySelector(selector), boxes[index]);
  const away = get(remoteIndex, ".place-away .remote-shot");
  const compact = width <= 760 && !(width > height && height <= 510);
  const source = get(remoteIndex, ".remote-takeoff");
  if (ribbon && (ribbon.width !== width || ribbon.height !== height)) {
    clearWake();
    paintedLight = null;
    for (const orbit of cueOrbits.values()) orbit.origin = null;
  }
  const start = { x: source.x + source.w, y: source.y + source.h * .56 };
  const end = compact
    ? { x: away.x + away.w * .79, y: away.y }
    : { x: away.x, y: away.y + away.h * .48 };
  const run = end.x - start.x;
  const controls = [
    { x: start.x + run * (compact ? .72 : .38), y: start.y },
    compact
      ? { x: end.x, y: end.y - (end.y - start.y) * .54 }
      : { x: end.x - run * .38, y: end.y },
  ];
  const watchBox = measure(watchDemo, boxes[watchIndex]);
  const displays = receiverGlass.map((glass) =>
    measure(glass, boxes[watchIndex]),
  );
  const composer = measure(watchComposer, boxes[watchIndex]);
  const heartButton = measure(castHeart, boxes[watchIndex]);
  const rects = anchors.map((box) => ({
    top: box.top + scroll,
    height: box.height,
    center: box.top + scroll + box.height / 2,
  }));
  ribbon = {
    width,
    height,
    compact,
    mastHeight: mast.offsetHeight,
    rects,
    transfer: {
      source,
      destination: away,
      cover: lightFrame(source, start, 2, Math.min(5, source.w * 0.08)),
      glass: lightFrame(away, end, compact ? 1 : 0, 9),
    },
    tunnel: {
      start,
      end,
      controls,
      span: Math.hypot(end.x - start.x, end.y - start.y),
      sourceRadius: Math.min(12, source.h * .12),
      screenRadius: Math.min(compact ? 16 : 27, (compact ? away.w : away.h) * .095),
    },
    watch: {
      composer: {
        x: composer.x + composer.w * 0.17,
        y: composer.y + composer.h * 0.62,
      },
      reactionButton: {
        x: heartButton.x + heartButton.w / 2,
        y: heartButton.y + heartButton.h / 2,
      },
      displays,
      originX: watchBox.x,
      originY: watchBox.y,
    },
  };
  const shelfWidth = posterWall.clientWidth;
  const shelfPositions = library.map(({ slot }) =>
    slot.offsetLeft / Math.max(1, shelfWidth - slot.offsetWidth));
  library.forEach(({ slot }, i) => {
    const wave =
      Math.cos(shelfPositions[i] * Math.PI * 2 + 0.35) *
      Math.min(19, width * 0.029);
    slot.style.setProperty("--shelf-wave", wave.toFixed(1) + "px");
  });
  measurePicks();
  buildHorizontalField(boxes);
  measureCue();
  const ratio = Math.min(devicePixelRatio || 1, compact ? 1.65 : 1.5);
  for (const [canvas, context] of [
    [storyCanvas, field],
    [featureCanvas, featureInk],
    [flightCanvas, effects],
  ]) {
    const w = Math.round(width * ratio),
      h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (context) context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  geometryDirty = false;
}

let cameraX = 0;
let travelDirection = 1;
let flightIntensity = 0;
let chapterOffsets = [];
let worldPosition;
let resetTravel = true;
// Adjacent scene origins are 3.64 viewport widths apart.
const chapterSpacing = 3.64;
const crossingTime = 3850;
let flightView = { from: 0, to: 0, phase: 0 };
const projectionShots = [...document.querySelectorAll(".projection-shot")];
// The document still owns scrolling and snapping. Its position gives the light
// a destination, while the camera has its own clock for the trip there.
function positionAtScroll(offset) {
  const stops = ribbon.rects;
  // The browser can adjust the scroll anchor slightly as a poster or the
  // address bar moves. That is still the same chapter, with its demo playing.
  const landingZone = Math.min(44, ribbon.height * 0.052);
  for (let index = stops.length - 1; index >= 0; index--) {
    const stop = stops[index];
    if (offset < stop.top - landingZone) continue;
    if (index === stops.length - 1) return index;
    const exit = stop.top + Math.max(0, stop.height - ribbon.height);
    const span = stops[index + 1].top - exit - 2 * landingZone;
    return index + clamp((offset - exit - landingZone) / span);
  }
  return 0;
}

function followScroll(offset, dt) {
  const target = positionAtScroll(offset);
  if (worldPosition === undefined || resetTravel) {
    clearWake();
    worldPosition = target;
    resetTravel = false;
  }
  const distance = target - worldPosition;
  // A second deliberate swipe can carry the camera further. An ordinary
  // one-chapter flick and a keyboard step travel at the same pace.
  const rate = (1 + 4 * Math.max(0, Math.abs(distance) - 1)) / crossingTime;
  const step = rate * dt;
  if (distance !== 0) travelDirection = Math.sign(distance);
  worldPosition =
    Math.abs(distance) <= step
      ? target
      : worldPosition + travelDirection * step;
  const from = Math.floor(worldPosition);
  const phase = worldPosition - from;
  markChapter(Math.round(worldPosition));
  rail.style.setProperty("--progress", worldPosition / (panels.length - 1));

  if (phase === 0) {
    flightIntensity = 0;
    flightView = { from, to: from, phase: 0 };
    cameraX = chapterOffsets[from];
    showProjection(from, from, 0);
    return;
  }

  const to = from + 1;
  const movement = ease(phase);
  flightView = { from, to, phase };
  flightIntensity = Math.sin(phase * Math.PI);
  const start = flightAnchor(from);
  const localX = lerp(
    start.x - chapterOffsets[from],
    flightAnchor(to).x - chapterOffsets[to],
    movement,
  );
  const track = ease(clamp(phase / 0.35)) * ease(clamp((1 - phase) / 0.35));
  const framedX = ribbon.width * (0.55 + 0.08 * Math.sin(phase * 2 * Math.PI));
  cameraX =
    lerp(chapterOffsets[from], chapterOffsets[to], movement) +
    (localX - framedX) * track;
  showProjection(from, to, phase);
}

// Both chapters share a compositor-pinned viewport for the entire journey.
// Only a chapter taller than the viewport can move vertically while reading it.
function chapterPose(index, offset) {
  const { from, to, phase } = flightView;
  const crossing = from !== to;
  const distance = index === from ? phase : 1 - phase;
  const { top, height } = ribbon.rects[index];
  return {
    x: crossing ? (chapterOffsets[index] - cameraX) * 0.54 : 0,
    y: -clamp(offset - top, 0, Math.max(0, height - ribbon.height)),
    opacity: crossing ? 1 - ease(clamp(distance / 0.29)) : 1,
  };
}

function presentChapters(offset) {
  const { from, to } = flightView;
  stage.toggleAttribute("data-crossing", from !== to);
  for (let index = 0; index < panels.length; index++) {
    const panel = panels[index];
    const visible = index === from || index === to;
    panel.toggleAttribute("data-in-view", visible);
    const inert = !visible || from !== to;
    if (panel.inert !== inert) panel.inert = inert;
    if (visible) {
      const { x, y, opacity } = chapterPose(index, offset);
      panel.style.translate =
        x || y ? x.toFixed(2) + "px " + y.toFixed(2) + "px" : "";
      panel.style.opacity = opacity < 1 ? opacity.toFixed(4) : "";
    } else if (panel.style.translate || panel.style.opacity) {
      panel.style.removeProperty("translate");
      panel.style.removeProperty("opacity");
    }
  }
}

const askColours = ["#4a335d9b", "#264a509b"];
const shotLight = {
  welcome: { colour: "#202831b8" },
  ask: { colour: askColours[0] },
  remote: {
    colour: "#314365ae",
    source: "img/story-home-away.webp",
    light: 0.5,
    blur: 14,
  },
  together: {
    colour: "#7042369a",
    source: "img/story-watch-together.webp",
    light: 0.39,
    blur: 34,
  },
  formats: { colour: "#25324783" },
  summary: { colour: "#254f549b" },
  get: { colour: "#55436fc9" },
};

function projectShot(node, index, visibility, pan) {
  const chapter = panels[index].dataset.panel;
  const shot = shotLight[chapter];
  const source = shot.source;
  if (node.dataset.shot !== chapter || node.dataset.source !== (source || "")) {
    node.dataset.shot = chapter;
    node.dataset.source = source || "";
    node.style.setProperty(
      "--shot-art",
      source ? 'url("' + source + '")' : "none",
    );
    node.style.setProperty("--image-light", shot.light || 0);
    node.style.setProperty("--shot-blur", (shot.blur || 0) + "px");
  }
  const round = Math.max(0, askExample);
  let colour = shot.colour;
  if (chapter === "ask") {
    const mix = ease(
      clamp(((elapsed.get("ask") || 0) - round * askRound) / 1300),
    );
    colour =
      "color-mix(in srgb, " +
      askColours[Math.max(0, round - 1)] +
      ", " +
      askColours[round] +
      " " +
      mix * 100 +
      "%)";
  }
  if (chapter === "together") {
    const roomOpen = ease(
      clamp(((elapsed.get("together") || 0) - watchTiming.closeUp) / 1660),
    );
    node.style.setProperty("--image-light", shot.light * (1 - 0.75 * roomOpen));
    colour =
      "color-mix(in srgb, " +
      shot.colour +
      ", #6b2d467a " +
      roomOpen * 100 +
      "%)";
  }
  node.style.setProperty("--shot-light", colour);
  node.style.setProperty("--shot-visibility", visibility);
  node.style.setProperty("--shot-pan", pan + "px");
  node.style.setProperty("--shot-scale", 1.03 + Math.abs(pan) / 2200);
}

function showProjection(from, to, travel) {
  const parallax = Math.min(123, ribbon.width * 0.12);
  const leaving = 1 - ease(clamp(travel / 0.32));
  const arriving = ease(clamp((travel - 0.68) / 0.32));
  projectShot(projectionShots[0], from, leaving, -travel * parallax);
  projectShot(projectionShots[1], to, arriving, (1 - travel) * parallax);
}

const ribbonColours = ["#19e2d3", "#268cff", "#8a5cf6"];
const chapterColours = [0, 2, 1, 2, 1, 0, 2].map(
  (index) => ribbonColours[index],
);
const chapterLight = [
  "#39859a",
  "#9873d6",
  "#5486b2",
  "#b16a9a",
  "#6774b1",
  "#398f82",
  "#8a5cf6",
];
// The live site's two waves use this stack of translucent strokes.
const ribbonLayers = [
  [0.55, 0.023],
  [0.32, 0.036],
  [0.17, 0.051],
  [0.08, 0.091],
  [0.03, 0.15],
  [0.009, 0.39],
];
function chapterWave(panel, bounds, offset) {
  const read = (selector) => measure(panel.querySelector(selector), bounds);
  const { width, height } = bounds;
  const centerX = (box) => box.x + box.w * 0.5;
  const centerY = (box) => box.y + box.h * 0.5;
  const at = (x, y, echo) => ({
    x: offset + x,
    y: clamp(y, height * 0.17, height * 0.87),
    echo: clamp(echo, height * 0.17, height * 0.9),
  });
  switch (panel.dataset.panel) {
    case "welcome": {
      const handset = read(".product-iphone");
      const tablet = read(".product-ipad");
      return [
        at(width * 0.09, height * 0.78, height * 0.84),
        at(
          centerX(tablet),
          tablet.y + tablet.h * 0.79,
          tablet.y + tablet.h * 0.92,
        ),
        at(
          width * 0.98,
          handset.y + handset.h * 0.58,
          handset.y + handset.h * 0.68,
        ),
      ];
    }
    case "ask": {
      // Run the ribbon behind the artwork. In landscape the question sits to
      // its left, so the line passes below the words before climbing to the film.
      const featured = featuredPosters[1] || libraryByTitle.get(examples[0].picks[0][0]);
      const film = measure(featured.frame, bounds);
      const query = read(".ask-query");
      const shelf = film.y + film.h * .57;
      const entry = Math.max(shelf - height * .025, query.y + query.h + height * .09);
      return [
        at(width * .15, entry, entry + height * .035),
        at(centerX(film), shelf, shelf - height * .024),
        at(width * .86, shelf - height * .035, shelf + height * .018),
      ];
    }
    case "remote": {
      const home = read(".place-home .remote-shot");
      const away = read(".place-away .remote-shot");
      const portrait = width <= 760;
      const gapCenter = portrait
        ? lerp(centerX(home), centerX(away), 0.49)
        : (home.x + home.w + away.x) * 0.5;
      const line = portrait
        ? home.y + home.h * 1.5
        : lerp(centerY(home), centerY(away), 0.5);
      return [
        at(centerX(home), centerY(home), centerY(home) - height * 0.065),
        at(gapCenter, line, line - height * 0.023),
        at(centerX(away), centerY(away), centerY(away) + height * 0.054),
      ];
    }
    case "together": {
      const screen = read(".watch-screen");
      const under = screen.y + screen.h * 0.92;
      return [
        at(screen.x + screen.w * 0.08, under, under - height * 0.06),
        at(centerX(screen), under + height * 0.025, under),
        at(
          screen.x + screen.w * 0.9,
          under - height * 0.02,
          under + height * 0.04,
        ),
      ];
    }
    case "formats": {
      const audio = read(".format-audio");
      const level = centerY(audio);
      return [
        at(width * 0.16, height * 0.67, height * 0.81),
        at(centerX(audio), level, level + height * 0.083),
        at(width * 0.95, level - height * 0.06, level - height * 0.12),
      ];
    }
    case "summary": {
      const list = read(".feature-list");
      return [
        at(width * 0.16, height * 0.73, height * 0.63),
        at(
          centerX(list),
          centerY(list) + list.h * 0.25,
          list.y + list.h * 0.21,
        ),
        at(width * 0.9, height * 0.47, height * 0.59),
      ];
    }
    case "get": {
      const device = read(".phone-dock");
      return [
        at(width * 0.15, height * 0.66, height * 0.83),
        at(
          centerX(device),
          device.y + device.h * 0.64,
          device.y + device.h * 0.37,
        ),
        at(width * 1.4, height * 0.37, height * 0.52),
      ];
    }
  }
}

function waveCurve(points, key) {
  return points.map((point, index) => {
    const before = points[index - 1];
    const after = points[index + 1];
    const y = point[key];
    let slope = 0;
    if (before && after) {
      const left = (y - before[key]) / (point.x - before.x);
      const right = (after[key] - y) / (after.x - point.x);
      if (left * right > 0) slope = (2 * left * right) / (left + right);
    }
    return { x: point.x, y, slope };
  });
}

function curveHeight(curve, x, end) {
  const a = curve[end - 1];
  const b = curve[end];
  const span = b.x - a.x;
  const t = clamp((x - a.x) / span);
  const bend = t * (1 - t);
  return (
    lerp(a.y, b.y, ease(t)) + span * bend * ((1 - t) * a.slope - t * b.slope)
  );
}

function softenWave(curve, width) {
  // Sample over a wide span so nearby scene anchors cannot create tight bends.
  const spacing = width * 0.105;
  const points = [];
  const start = curve[0].x;
  const end = curve.at(-1).x;
  const offsets = [-0.46, -0.31, -0.155, 0, 0.155, 0.31, 0.46];
  const weights = [1, 6, 15, 20, 15, 6, 1];
  for (let x = start; x < end + spacing; x += spacing) {
    const y =
      offsets.reduce(
        (sum, offset, index) =>
          sum + weights[index] * sampleWave(curve, x + offset * width),
        0,
      ) / 64;
    points.push({ x, y });
  }
  return waveCurve(points, "y");
}

function buildHorizontalField(bounds) {
  const { width, height } = bounds[0];
  chapterOffsets = bounds.map((_, i) => i * width * chapterSpacing);
  const points = [{ x: -width * 0.4, y: height * 0.59, echo: height * 0.76 }];
  panels.forEach((panel, index) => {
    const origin = chapterOffsets[index];
    points.push(...chapterWave(panel, bounds[index], origin));
    if (index === panels.length - 1) return;
    const bend = Math.min(width * 0.19, height * 0.16) * flightArcs[index];
    points.push(
      {
        x: lerp(origin, chapterOffsets[index + 1], 0.4),
        y: height * 0.54 + bend,
        echo: height * 0.59 + bend * 0.72,
      },
      {
        x: lerp(origin, chapterOffsets[index + 1], 0.7),
        y: height * 0.55 - bend * 0.53,
        echo: height * 0.63 - bend * 0.73,
      },
    );
  });
  points.sort((a, b) => a.x - b.x);
  const ordered = [];
  for (const point of points) {
    const last = ordered.at(-1);
    if (last && point.x - last.x < width * 0.018) {
      last.y = (last.y + point.y) / 2;
      last.echo = (last.echo + point.echo) / 2;
    } else ordered.push(point);
  }
  const route = waveCurve(ordered, "y");
  ribbon.main = softenWave(route, width);
  ribbon.echo = softenWave(waveCurve(ordered, "echo"), width);
  measureFlightStops(bounds);
}

function ribbonDrift(x, now, phase = 0) {
  const range = Math.min(12, ribbon.height * 0.016);
  return (
    (1 - flightIntensity) *
    range *
    Math.sin(now * 0.00078 + x / (ribbon.width * 0.51) + phase)
  );
}

function traceWave(context, curve, left, right, step, now, phase) {
  let end = 1;
  context.beginPath();
  for (let x = left; x <= right + step; x += step) {
    while (end < curve.length - 1 && curve[end].x < x) end++;
    const y = curveHeight(curve, x, end) + ribbonDrift(x, now, phase);
    if (x === left) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
}

function drawLighting(context, left, right) {
  const { width, height } = ribbon;
  const radius = Math.max(width * 0.74, height * 0.53);
  chapterOffsets.forEach((offset, index) => {
    const x = offset + width * 0.56;
    if (x + radius < left || x - radius > right) return;
    const y = height * (index % 2 ? 0.54 : 0.68);
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, chapterLight[index] + "38");
    glow.addColorStop(1, chapterLight[index] + "00");
    context.fillStyle = glow;
    context.fillRect(
      Math.max(left, x - radius),
      0,
      Math.min(right, x + radius) - Math.max(left, x - radius),
      height,
    );
  });
}

function sampleWave(curve, x) {
  let left = 1;
  let right = curve.length - 1;
  while (left < right) {
    const middle = (left + right) >>> 1;
    if (curve[middle].x < x) left = middle + 1;
    else right = middle;
  }
  return curveHeight(curve, x, left);
}

const ribbonGrain = Array.from({ length: 112 }, (_, index) => ({
  phase: (index * 0.61803399) % 1,
  height: Math.sin(index * 3.91) * (0.16 + (index % 11) / 13),
  size: 0.42 + (index % 9) * 0.11,
  speed: 0.000041 + (index % 8) * 0.0000044,
}));
let ribbonPointer;
let looseLight = [];

function scatterLight(point, colour, now, count) {
  for (let index = 0; index < count; index++) {
    const angle = index * 2.39996;
    const speed = 26 + (index % 9) * 18;
    looseLight.push({
      ...point,
      colour,
      began: now,
      age: 580 + (index % 7) * 152,
      dx: 31 + Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed * 0.65,
      size: 0.55 + (index % 6) * 0.19,
    });
  }
  if (looseLight.length > 72) looseLight = looseLight.slice(-72);
}

function drawRibbonParticles(context, now) {
  const { width } = ribbon;
  const { from, to, phase } = flightView;
  const colour = lightColour(from, to, phase);
  const pointer = ribbonPointer;
  const attention = pointer
    ? 1 - ease(clamp((now - pointer.at - 200) / 450))
    : 0;
  const radius = Math.min(134, width * 0.28);
  const count = width <= 760 ? 64 : ribbonGrain.length;
  context.save();
  context.fillStyle = colour;
  for (let index = 0; index < count; index++) {
    const grain = ribbonGrain[index];
    const drift =
      grain.phase +
      now * grain.speed -
      (cameraX / width) * (0.18 + grain.size * 0.3);
    const across = drift - 1.18 * Math.floor(drift / 1.18);
    let x = cameraX + (across - 0.09) * width;
    let y =
      sampleWave(ribbon.main, x) +
      ribbonDrift(x, now) +
      grain.height * Math.min(68, width * 0.142) +
      Math.sin(now * 0.0014 + index) * 7;
    const base =
      0.17 + 0.31 * (0.5 + 0.5 * Math.sin(now * 0.0031 + index * 1.42));
    let response = 0;
    if (pointer && attention > 0) {
      const dx = x - cameraX - pointer.x;
      const dy = y - pointer.y;
      const distance = Math.hypot(dx, dy);
      response = (1 - ease(clamp(distance / radius))) * attention;
      const angle = Math.atan2(dy, dx) + response * 0.79;
      x += Math.cos(angle) * response * 50;
      y += Math.sin(angle) * response * 35;
    }
    const opacity = base * (1 - flightIntensity * 0.64) + response * 0.53;
    context.globalAlpha = opacity;
    context.beginPath();
    context.arc(x, y, grain.size + response * 0.9, 0, Math.PI * 2);
    context.fill();
  }

  looseLight = looseLight.filter((grain) => {
    const time = clamp((now - grain.began) / grain.age);
    if (time === 1) return false;
    const movement = 1 - (1 - time) ** 2;
    context.fillStyle = grain.colour;
    context.globalAlpha = (1 - time) ** 1.35;
    context.beginPath();
    context.arc(
      grain.x + grain.dx * movement,
      grain.y + grain.dy * movement,
      grain.size * (1 - time * 0.4),
      0,
      Math.PI * 2,
    );
    context.fill();
    return true;
  });
  context.restore();
}

function paintHorizontalField(now) {
  const { width, height } = ribbon;
  const context = field;
  context.clearRect(0, 0, width, height);
  context.save();
  context.translate(-cameraX, 0);
  drawLighting(context, cameraX, cameraX + width);

  const end = chapterOffsets.at(-1) + width;
  const gradient = context.createLinearGradient(0, 0, end, 0);
  chapterColours.forEach((colour, index) => {
    gradient.addColorStop(chapterOffsets[index] / end, colour);
  });
  gradient.addColorStop(1, chapterColours.at(-1));
  context.strokeStyle = gradient;
  context.lineJoin = "round";
  const band = Math.min(width * 0.95, height * 0.97);
  const margin = band * 0.34;
  const welcomeFocus = 1 - ease(clamp(cameraX / width));
  const exposure = (1 - flightIntensity * 0.43) * (1 - welcomeFocus * 0.28);
  for (const [curve, strength, phase] of [
    [ribbon.echo, 0.6, Math.PI * 0.73],
    [ribbon.main, 1, 0],
  ]) {
    traceWave(
      context,
      curve,
      cameraX - margin,
      cameraX + width + margin,
      Math.max(4, width / 120),
      now,
      phase,
    );
    for (const [scale, opacity] of ribbonLayers) {
      context.lineWidth = band * scale;
      context.globalAlpha = opacity * strength * exposure;
      context.stroke();
    }
  }

  const sweep = Math.sin(now * 0.00046) * 0.13 * (1 - flightIntensity);
  const lead = cameraX + width * (0.58 + sweep);
  const light = context.createLinearGradient(
    lead - width * 0.32,
    0,
    lead + width * 0.27,
    0,
  );
  light.addColorStop(0, "#b4dcff00");
  light.addColorStop(0.56, "#d5eaffb3");
  light.addColorStop(1, "#d5eaff00");
  context.strokeStyle = light;
  context.lineWidth = clamp(width * 0.0023, 1.6, 3.4);
  context.globalAlpha = 0.86 * exposure;
  traceWave(
    context,
    ribbon.main,
    cameraX,
    cameraX + width,
    Math.max(4, width / 120),
    now,
    0,
  );
  context.stroke();

  drawRibbonParticles(context, now);
  context.restore();
}

const flightColours = [
  "#9bffed",
  "#d6b9ff",
  "#93dfff",
  "#ffd0ec",
  "#a7deff",
  "#acffe8",
  "#e1caff",
];
const flightArcs = [-0.83, -0.97, 0.74, -0.91, 0.72, 0.67];
let flightStops = [];
const featureList = document.querySelector(".feature-list");
const openingGlint = panels[0].querySelector(".opening-glint");
const inviteGlyph = inviteCard.querySelector("small img");
const syncLamp = watchDemo.querySelector(".sync-label .signal");
const finishIndex = panels.length - 1;

function spot(box, u, v, fused = 0) {
  return { x: box.x + box.w * u, y: box.y + box.h * v, fused };
}
function liveSpot(index, node, u, v, fused = 0) {
  return spot(measure(node, panels[index].getBoundingClientRect()), u, v, fused);
}
function beat(time, start, end) {
  return ease(clamp((time - start) / (end - start)));
}
function glide(a, b, t, arc = 0) {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - Math.sin(Math.PI * t) * arc,
    fused: lerp(a.fused || 0, b.fused || 0, t) };
}
function measureFlightStops(bounds) {
  const box = (index, node) => measure(node, bounds[index]);
  const caret = box(askIndex, askCaret);
  const ink = box(askIndex, askCaret.parentElement);
  const print = box(formatsIndex, formatDisplay.querySelector(".format-picture"));
  const badge = box(finishIndex, panels[finishIndex].querySelector(".store img"));
  const badgeGap = Math.min(3.2, badge.h * .07);
  const rows = [];
  delete featureList.dataset.lightRow;
  for (const item of featureList.children) {
    const rect = measure(item, featureList.closest(".scene").getBoundingClientRect());
    let row = rows.find(row => Math.abs(row.y - rect.y) < 3);
    if (!row) {
      row = { x: rect.x, y: rect.y, items: [] };
      rows.push(row);
    }
    row.items.push(item);
  }
  const screen = ribbon.transfer.destination;
  const marks = ribbon.marks = {
    rim: spot(box(0, openingGlint), .5, .5),
    empty: { x: ink.x + parseFloat(getComputedStyle(askCaret).fontSize) * .065 + caret.w / 2, y: caret.y + caret.h / 2 },
    sender: spot(box(watchIndex, roomLines[0]), 0, .74),
    sync: spot(box(watchIndex, syncLamp), .5, .5, 1),
    tv: spot(print, .68, .99),
    channels: channelLamps.map(lamp => spot(box(formatsIndex, lamp.querySelector("i")), .5, .5, 1)),
    source: ribbon.tunnel.start,
    playerExit: ribbon.compact ? spot(screen, .44, 1) : spot(screen, .998, .87),
    rows,
    dock: spot(box(finishIndex, phoneDock), .10, .72),
    badge: {
      x: badge.x + badge.w / 2, y: badge.y + badge.h / 2,
      rx: badge.w / 2 + badgeGap, ry: badge.h / 2 + badgeGap,
      radius: badge.h * .175 + badgeGap,
    },
  };
  flightStops = [marks.rim, marks.empty, marks.source, marks.sender, marks.tv, rows[0], marks.dock]
    .map((mark, i) => ({ x: chapterOffsets[i] + mark.x, y: mark.y }));
}

function remoteLight(time, marks) {
  const { start, end } = ribbon.tunnel;
  if (time < remotePace.connect) {
    const lip = liveSpot(remoteIndex, remoteCover, 1, .56);
    const p = glide(start, lip, beat(time, 0, 350) * (1 - beat(time, 780, remotePace.connect)));
    p.fused = .9 * beat(time, 200, 820);
    return p;
  }
  if (time < remotePace.linked) {
    const t = beat(time, remotePace.connect, remotePace.linked);
    return { ...tunnelPoint(t), fused: .9 * (1 - beat(t, 0, .25)) };
  }
  // The point goes into the receiving glass with the first data. The frame
  // holds its light while the film resolves. It emerges at the far edge.
  const exit = marks.playerExit;
  const through = glide(end, exit, beat(time, remotePace.arrive, remotePace.finish));
  through.fused = beat(time, remotePace.linked, remotePace.linked + 330) *
    (1 - beat(time, remotePace.finish - 90, remotePace.finish + 390));
  return through;
}

function togetherLight(time, marks) {
  const t = watchTiming;
  const sender = marks.sender;
  if (time < t.invite - 550) return { ...sender, fused: .82 * beat(time, 520, 1130) };
  if (time < t.join + 900) {
    const invitation = liveSpot(watchIndex, inviteGlyph, .5, .5, .91);
    if (time < t.join) return glide(sender, invitation, beat(time, t.invite - 550, t.invite + 300), 11);
    return glide(invitation, marks.sync, beat(time, t.join, t.join + 900), 9);
  }
  // The same point that lights the invite joins the first typed message.
  // The existing fork carries it to both physical displays.
  if (time < t.receive + 1120 && time >= t.chat - 1120) {
    const senderPort = ribbon.watch.composer;
    if (time < t.chat) return glide(marks.sync, senderPort, beat(time, t.chat - 1120, t.chat), 12);
    const message = watchSignalPath(false);
    if (time < t.receive) {
      const along = beat(time, t.chat, t.receive);
      return { ...message.point(along, message.ends[0]), fused: .78 * Math.sin(Math.PI * along) };
    }
    return glide(message.ends[0], marks.sync, beat(time, t.receive + 160, t.receive + 1120), 8);
  }
  return marks.sync;
}

function cinemaLight(time, marks) {
  if (time < cinemaStart) return { ...marks.tv, fused: beat(time, 180, 850) };
  // The head is embodied by the brightest channel until it leaves the bass lamp.
  const powers = cinemaSignal?.levels;
  const channel = powers && time < cinemaStart + bassEntry
    ? powers.indexOf(Math.max(...powers)) : 4;
  const lamp = marks.channels[channel];
  return { ...lamp, fused: 1 - beat(time, cinemaEnd - 160, cinemaEnd + 450) };
}

function orbitAngle(seconds) {
  const turn = seconds * 1.24;
  return turn + .22 * Math.sin(turn);
}

// One quarter of the badge is a straight, a circular corner, and a straight.
// Mirror that quarter to keep the light outside the official mark at every size.
function badgeOrbit(badge, seconds) {
  const quarter = (orbitAngle(seconds) * 2 / Math.PI) % 4;
  const quadrant = Math.floor(quarter);
  const part = quarter - quadrant;
  const { rx, ry, radius } = badge;
  const side = ry - radius, top = rx - radius, arc = Math.PI * radius / 2;
  const distance = (quadrant % 2 ? 1 - part : part) * (side + arc + top);
  const angle = clamp((distance - side) / arc) * Math.PI / 2;
  const x = top + radius * Math.cos(angle) - Math.max(0, distance - side - arc);
  const y = Math.min(distance, side) + radius * Math.sin(angle);
  return { x: badge.x + (quadrant === 0 || quadrant === 3 ? x : -x),
    y: badge.y + (quadrant < 2 ? y : -y) };
}

function featureBeat(time) {
  const progress = Math.min(ribbon.marks.rows.length - .0001,
    clamp((time - 250) / 5450) * ribbon.marks.rows.length);
  return { row: Math.floor(progress), fraction: progress % 1 };
}
function lightFeatureRow(time) {
  const { row, fraction } = featureBeat(time);
  const rows = ribbon.marks.rows;
  if (featureList.dataset.lightRow !== String(row) || !rows[row].items[0].hasAttribute("data-lit-row")) {
    featureList.dataset.lightRow = row;
    rows.forEach((group, i) => group.items.forEach(node => node.toggleAttribute("data-lit-row", i === row)));
  }
  featureList.style.setProperty("--rule-reach", beat(fraction, 0, .67));
  featureList.style.setProperty("--rule-light", 1 - beat(fraction, .42, .97));
}
function featureLight(chapter, time) {
  const marks = ribbon.marks;
  switch (panels[chapter].dataset.panel) {
    case "welcome": return liveSpot(0, openingGlint, .5, .5, .35 * (1 - beat(time, 350, 950)));
    case "ask": return liveSpot(askIndex, askCaret, .5, .5, beat(time, 40, 390));
    case "remote": return remoteLight(time, marks);
    case "together": return togetherLight(time, marks);
    case "formats": return cinemaLight(time, marks);
    case "summary": {
      const { row, fraction } = featureBeat(time), rows = marks.rows;
      return glide(rows[row], rows[Math.min(row + 1, rows.length - 1)], beat(fraction, .54, .99));
    }
    case "get": {
      const point = badgeOrbit(marks.badge, Math.max(0, time - 1510) / 1000);
      return time >= 1910 ? point : glide(marks.dock, point, beat(time, 180, 1910), ribbon.compact ? 9 : -23);
    }
  }
}

// Samples live in world coordinates. Already-emitted light stays where it
// was shed when the reader reverses, docks, or the camera moves past it.
const wakeLife = 730;
const wakeSamples = [];
let wakeSparks = [];
let nextSparkAt = 0;
let sparkNumber = 0;

function clearWake() {
  wakeSamples.length = 0;
  wakeSparks.length = 0;
  nextSparkAt = 0;
}

function recordWake(x, y, now, colour, tint, energy) {
  let prev = wakeSamples.at(-1);
  if (prev && (now - prev.at > 220 || Math.hypot(x - prev.x, y - prev.y) > ribbon.width * .55)) {
    clearWake();
    prev = undefined;
  }
  while (wakeSamples.length && now - wakeSamples[0].at > wakeLife) wakeSamples.shift();
  if (prev) {
    const dt = now - prev.at;
    const dx = x - prev.x, dy = y - prev.y;
    const distance = Math.hypot(dx, dy);
    if (dt > 0 && distance > .12) {
      const interval = (ribbon.compact ? 24 : 16) / (.15 + .85 * energy);
      for (let at = Math.max(prev.at, nextSparkAt); at < now; at = nextSparkAt) {
        const u = (at - prev.at) / dt;
        const id = ++sparkNumber;
        const grain = (id * .618033989) % 1;
        const lift = ((id * .754877666) % 1 - .5) * (ribbon.compact ? 39 : 65) * (.25 + .75 * energy);
        const slip = Math.min(distance / dt, ribbon.width / 550) * (18 + 34 * grain);
        wakeSparks.push({ at, age: 430 + grain * 460, colour,
          x: lerp(prev.x, x, u), y: lerp(prev.y, y, u),
          dx: (dx * slip - dy * lift) / distance, dy: (dy * slip + dx * lift) / distance,
          radius: .55 + ((id * .414214) % 1) * .78, power: .18 + .77 * energy });
        nextSparkAt = at + interval * (.54 + .92 * ((id * .56984) % 1));
      }
    }
  }
  wakeSamples.push({ x, y, at: now, colour, tint, energy });
}

function wakePath(points) {
  const path = new Path2D();
  path.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], q = points[i + 1];
    path.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  path.lineTo(points.at(-1).x, points.at(-1).y);
  return path;
}

function drawWake(context, now, presence) {
  if (wakeSamples.length < 2) return;
  const head = wakeSamples.at(-1), tail = wakeSamples[0];
  const distance = Math.hypot(head.x - tail.x, head.y - tail.y);
  const reach = ribbon.compact ? 19 : 37;
  context.save();
  context.translate(-cameraX, 0);
  context.lineJoin = "round";
  context.lineCap = "round";
  // A soft spine and two thin filaments come from the same exposure. The
  // filaments loosen as they age, while their tips always meet at the core.
  const wake = context.createLinearGradient(tail.x, tail.y, head.x + .001, head.y);
  wake.addColorStop(0, tail.colour + "00");
  wake.addColorStop(.24, tail.colour + "28");
  wake.addColorStop(.65, head.colour + "a8");
  wake.addColorStop(.88, head.colour);
  wake.addColorStop(1, "#f5fcff");
  context.strokeStyle = wake;
  const upper = [], lower = [];
  for (let i = 0; i < wakeSamples.length; i++) {
    const p = wakeSamples[i], before = wakeSamples[Math.max(0, i - 1)];
    const after = wakeSamples[Math.min(wakeSamples.length - 1, i + 1)];
    const dx = after.x - before.x, dy = after.y - before.y;
    const length = Math.hypot(dx, dy) || 1;
    const normal = (dx < 0 ? -1 : 1) / length;
    const age = (now - p.at) / wakeLife;
    const width = reach * p.energy * age ** .72;
    const turn = age * 5.2 - p.at * .0028;
    const high = width * (.48 + .68 * Math.sin(turn));
    const low = -width * (.45 + .62 * Math.sin(turn + 1.14));
    upper.push({ x: p.x - dy * normal * high, y: p.y + dx * normal * high });
    lower.push({ x: p.x - dy * normal * low, y: p.y + dx * normal * low });
  }
  const light = presence * (.27 + .73 * Math.min(1, distance / (ribbon.width * .35)));
  const spine = wakePath(wakeSamples);
  const veil = wakePath(upper.concat(lower.slice().reverse()));
  veil.closePath();
  const tint = context.createLinearGradient(tail.x, tail.y, head.x + .001, head.y);
  tint.addColorStop(0, tail.tint + "00");
  tint.addColorStop(.3, tail.tint + "88");
  tint.addColorStop(.72, head.tint + "c6");
  tint.addColorStop(1, head.colour);
  context.fillStyle = tint;
  context.globalAlpha = .35 * light;
  context.fill(veil);
  context.globalAlpha = light * .18;
  context.lineWidth = ribbon.compact ? 5 : 8;
  context.shadowBlur = 10;
  context.shadowColor = head.colour;
  context.stroke(spine);
  context.shadowBlur = 0;
  context.globalAlpha = light * .88;
  context.lineWidth = ribbon.compact ? 1.35 : 1.75;
  context.stroke(spine);
  context.globalAlpha = light * .68;
  context.lineWidth = .92;
  context.stroke(wakePath(upper));
  context.globalAlpha = light * .46;
  context.stroke(wakePath(lower));

  wakeSparks = wakeSparks.filter(p => now - p.at < p.age);
  for (const p of wakeSparks) {
    const age = (now - p.at) / p.age;
    const drift = age * (2 - age);
    const x = p.x + p.dx * drift, y = p.y + p.dy * drift;
    const fade = presence * (1 - age) ** 1.45 * p.power;
    context.globalAlpha = fade;
    context.fillStyle = p.colour;
    context.beginPath();
    context.arc(x, y, p.radius * (1 - .4 * age), 0, Math.PI * 2);
    context.fill();
    if (p.radius > 1.14) shine(context, x, y, 4.1, p.colour, fade * .28);
  }
  context.restore();
}

function flightAnchor(chapter) {
  return chapter === lastLanding && paintedLight?.chapter === chapter ? paintedLight : flightStops[chapter];
}

function sceneLight(chapter, now) {
  if (heldLight?.chapter === chapter) return heldLight;
  if (chapter === 0 && launchLight && travelDirection === 1) {
    return { x: launchLight.u * ribbon.width, y: launchLight.v * ribbon.height, fused: 0 };
  }
  const name = panels[chapter].dataset.panel;
  const shift = chapterPose(chapter, window.scrollY).y;
  const orbit = cueOrbits.get(chapter);
  const orbiting = orbit && chapter === lastLanding && now > orbit.since && orbit.y + shift <= ribbon.height - 4;
  if (!orbiting || !orbit.origin) {
    const spot = featureLight(chapter, elapsed.get(name) || 0);
    const x = chapterOffsets[chapter] + spot.x, y = spot.y;
    if (!orbiting) return { x, y: y + shift, fused: spot.fused };
    orbit.origin = { x, y, fused: spot.fused || 0 };
  }
  // The actual travelling light leaves its feature, skims the bottom margin
  // and traces the outside of the invitation. The words stay clear throughout.
  const time = now - orbit.since;
  const start = orbit.origin;
  const near = start.x >= orbit.x ? 1 : -1;
  const seconds = Math.max(0, time - 1400) / 1000;
  const phase = orbitAngle(seconds);
  const orbitX = orbit.x + near * orbit.rx * Math.cos(phase);
  const orbitY = orbit.y + shift + near * orbit.ry * Math.sin(phase);
  if (time >= 1400) return { x: orbitX, y: orbitY };
  const t = ease(time / 1400), u = 1 - t;
  const sweep = near * Math.min(ribbon.width * .09, 82);
  return {
    x: u*u*u*start.x + 3*u*u*t*(start.x + sweep * .24) + 3*u*t*t*(orbitX + sweep) + t*t*t*orbitX,
    y: u*u*u*(start.y + shift) + 3*u*u*t*lerp(start.y + shift, orbitY, .75) + 3*u*t*t*(orbitY + 9) + t*t*t*orbitY,
    fused: start.fused * (1 - beat(t, 0, .35)),
  };
}

function lightColour(from, to, amount, palette = flightColours) {
  const a = parseInt(palette[from].slice(1), 16);
  const b = parseInt(palette[to].slice(1), 16);
  let shade = 0;
  for (const shift of [16, 8, 0]) {
    const low = (a >> shift) & 255;
    const high = (b >> shift) & 255;
    shade += Math.round(lerp(low, high, amount)) << shift;
  }
  return "#" + shade.toString(16).padStart(6, "0");
}

function paintDot(context, x, y, colour, intensity, fused) {
  const visible = (1 - fused) *
    ease(clamp((y - ribbon.mastHeight - 7) / 17)) *
    ease(clamp((ribbon.height - y - 4) / 15));
  const atRest = flightView.from === flightView.to;
  const orbit = !scrollCue.hidden && atRest && cueOrbits.get(activeChapter);
  lightButton.hidden = Boolean(orbit) || !atRest || activeChapter === panels.length - 1 ||
    x < 24 || x > ribbon.width - 24 || visible < 1;
  if (orbit) {
    // All coordinates come from the same painted frame, including on iOS
    // while the viewport changes height. Measuring the label happens on resize.
    const dx = x + cameraX - orbit.x;
    const dy = y - orbit.y - chapterPose(activeChapter, window.scrollY).y;
    cueLight.style.setProperty("--hit-x", dx.toFixed(2) + "px");
    cueLight.style.setProperty("--hit-y", dy.toFixed(2) + "px");
  }
  if (atRest) paintedLight = { chapter: activeChapter, x: x + cameraX, y, fused };
  if (!visible) return;
  if (!lightButton.hidden) {
    lightButton.style.setProperty("--dot-x", x + "px");
    lightButton.style.setProperty("--dot-y", y + "px");
  }
  const radius = (ribbon.compact ? 12 : 16) + intensity * 14;
  const resting = activeChapter === formatsIndex ? .28 : .40;
  shine(context, x, y, radius, colour, lerp(resting, .52, intensity) * visible);
  shine(context, x, y, 4.8 + intensity * 4.2, colour, visible * .85);
  context.globalAlpha = visible;
  context.fillStyle = "#f7ffff";
  context.beginPath();
  context.arc(x, y, 1.7 + intensity * 1.65, 0, Math.PI * 2);
  context.fill();
}

function drawFlight(now) {
  const { from, to, phase } = flightView;
  const head = ease(phase);
  let tip, colour;
  if (from === to) {
    tip = sceneLight(from, now);
    colour = flightColours[from];
  } else {
    const start = flightAnchor(from), end = flightAnchor(to);
    const heightAt = (x) => sampleWave(ribbon.main, x) + ribbonDrift(x, now);
    const x = lerp(start.x, end.x, head);
    const y = heightAt(x) +
      (start.y - heightAt(start.x)) * (1 - ease(clamp(head / .28))) +
      (end.y - heightAt(end.x)) * ease(clamp((head - .72) / .28));
    tip = { x, y, fused: (start.fused || 0) * (1 - beat(head, 0, .10)) + (end.fused || 0) * beat(head, .90, 1) };
    colour = lightColour(from, to, head);
  }
  const tint = lightColour(from, to, head, chapterColours);
  const fused = tip.fused || 0;
  if (from === askIndex || to === askIndex) {
    askQuery.style.setProperty("--caret-occupied", from === to ? fused : (from === askIndex ? (flightAnchor(from).fused || 0) * (1 - beat(head, 0, .1)) : 0));
  }
  if (fused < .985) {
    recordWake(tip.x, tip.y, now, colour, tint, flightIntensity);
    drawWake(effects, now, 1 - fused);
  } else if (wakeSamples.length) clearWake();
  paintDot(effects, tip.x - cameraX, tip.y, colour, flightIntensity, fused);
}

function chapterAt(center) {
  let index = 0;
  while (
    index + 1 < panels.length &&
    center > (ribbon.rects[index].center + ribbon.rects[index + 1].center) / 2
  )
    index++;
  return index;
}
function markChapter(index) {
  if (index === activeChapter) return;
  activeChapter = index;
  const panel = panels[index];
  setScrollCue(false);
  if (index < panels.length - 1) {
    panel.append(scrollCue);
    scrollCue.href = chapterLinks[index + 1].hash;
    if (index !== lastLanding) cueOrbits.delete(index);
    labelCue();
  }
  // At the midpoint neither scene is on camera. Prepare the returning scene
  // before it appears, while a half-finished swipe can still return to its own beat.
  const motion = document.documentElement.classList.contains("motion");
  if (index !== lastLanding && motion) {
    if (panel.dataset.panel === "ask") {
      resetLibrary();
      askExample = -1;
    }
    if (panel.dataset.panel === "get") phoneModel.reset();
    elapsed.set(panel.dataset.panel, 0);
    showChapterTime(panel.dataset.panel, 0);
  } else if (!motion && panel.dataset.panel === "get") {
    phoneModel.reset();
    showPhone(0);
  }
  stage.dataset.active = panel.dataset.panel;
  for (const link of chapterLinks) {
    if (link.hash === "#" + panel.dataset.panel)
      link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  rail.style.setProperty("--progress", index / (panels.length - 1));
  const next = chapterLinks[index + 1];
  if (next) {
    lightButton.href = next.hash;
    if (index !== 0) lightButton.setAttribute("aria-label", "Continue to " + next.textContent);
  }
}
function drawSceneEffects(index, offset, draw) {
  if (index !== flightView.from && index !== flightView.to) return;
  const { x, y, opacity } = chapterPose(index, offset);
  if (opacity <= 0) return;
  featureCanvas.style.opacity = String(opacity);
  featureInk.save();
  featureInk.translate(x, y);
  draw(featureInk);
  featureInk.restore();
}

function advanceChapter(name, dt) {
  const previous = elapsed.get(name) || 0;
  const duration = durations[name] || 0;
  // The clock pauses when the tab is hidden. Slow visible frames should still
  // advance typing, poster lifts and recordings by the time the viewer waited.
  const current = Math.min(duration, previous + dt);
  if (current !== previous || !elapsed.has(name)) {
    elapsed.set(name, current);
    showChapterTime(name, current);
  }
}

function update(now) {
  frame = 0;
  if (document.hidden || !stage.isConnected) return;
  const resized = geometryDirty || !ribbon;
  const frameTime = lastTick === undefined ? 16 : Math.max(0, now - lastTick);
  if (resized) measureStage();
  const offset = window.scrollY;
  const center = offset + ribbon.height / 2;
  mast.toggleAttribute("data-scrolled", offset > 34);
  if (!document.documentElement.classList.contains("motion") || !stageVisible) {
    markChapter(chapterAt(center));
    setScrollCue(stageVisible);
    lastScroll = offset;
    lastTick = undefined;
    syncPhonePlayback(false);
    return;
  }
  if (!resized && now - lastDraw < 29 && offset === lastScroll) {
    if (worldPosition === askIndex && positionAtScroll(offset) === askIndex) {
      const previousText = mood.textContent;
      advanceChapter("ask", frameTime);
      if (paintedLight?.fused === 1 && paintedLight.chapter === askIndex && previousText !== mood.textContent) {
        // Glyphs can advance between canvas frames. A swipe on that frame
        // should launch from the caret the reader actually sees.
        const caret = askCaret.getBoundingClientRect();
        paintedLight.x = cameraX + caret.left + caret.width / 2;
        paintedLight.y = caret.top + caret.height / 2;
      }
      lastTick = now;
    }
    requestDraw();
    return;
  }
  lastTick = now;
  lastDraw = now;
  followScroll(offset, frameTime);
  presentChapters(offset);
  const index = activeChapter;
  const name = panels[index].dataset.panel;
  // Give the arriving light the first beat. The demo clock starts at docking.
  const landed =
    flightView.from === flightView.to &&
    Math.abs(positionAtScroll(offset) - index) < 0.001;
  if (launchLight && (travelDirection < 0 || (landed && index !== 0) ||
      (landed && index === 0 && now - launchLight.at > 700))) launchLight = null;
  if (landed) {
    advanceChapter(name, lastLanding === index ? frameTime : 0);
    lastLanding = index;
  }
  setScrollCue(landed && (elapsed.get(name) || 0) >= cueTimes[name]);
  syncPhonePlayback(landed && name === "get");
  effects.clearRect(0, 0, ribbon.width, ribbon.height);
  featureInk.clearRect(0, 0, ribbon.width, ribbon.height);
  lastScroll = offset;
  const inCinema = clamp(1 - Math.abs(worldPosition - formatsIndex) * 2);
  stage.style.setProperty(
    "--cinema-dark",
    inCinema * ease(clamp(((elapsed.get("formats") || 0) - 320) / 1250)),
  );
  paintHorizontalField(now);
  drawSceneEffects(remoteIndex, offset, drawRemoteTransfer);
  drawSceneEffects(watchIndex, offset, drawWatchSignal);
  effects.save();
  drawFlight(now);
  effects.restore();
  requestDraw();
}
function requestDraw() {
  if (!frame && !document.hidden && stage.isConnected) frame = requestAnimationFrame(update);
}
function changeMode() {
  if (!stage.isConnected) return;
  const motion = preference.matches && Boolean(field && featureInk && effects);
  const chapter =
    stage.hasAttribute("data-crossing") && ribbon
      ? Math.round(positionAtScroll(lastScroll))
      : activeChapter;
  const oldFrame = ribbon?.rects[chapter];
  const inside = oldFrame
    ? clamp(
        lastScroll - oldFrame.top,
        0,
        Math.max(0, oldFrame.height - ribbon.height),
      )
    : 0;
  const last = ribbon?.rects.at(-1);
  const inStory =
    last &&
    lastScroll <= last.top + Math.max(0, last.height - ribbon.height) + 4;
  document.documentElement.classList.add("enhanced");
  document.documentElement.classList.toggle("motion", motion);
  setChapterAnchors(motion);
  if (motion) {
    resetLibrary();
    askExample = -1;
    for (const name of Object.keys(durations))
      showChapterTime(name, elapsed.get(name) || 0);
  } else {
    flightView = { from: 0, to: 0, phase: 0 };
    stage.removeAttribute("data-crossing");
    for (const panel of panels) {
      panel.inert = false;
      panel.removeAttribute("data-in-view");
      panel.style.removeProperty("translate");
      panel.style.removeProperty("opacity");
    }
    resetTravel = true;
    lightButton.hidden = true;
    watchPacket.hidden = true;
    for (const property of ["--shelf-dim", "--pick-lift", "--reception"])
      remoteDemo.style.removeProperty(property);
    remoteDemo.dataset.remotePhase = "playing";
    routeLabel.textContent = "Encrypted via Tailscale";
    showStaticAsk();
    seekWatch(1);
    stageCinema(cinemaEnd, true);
    showPhone(0);
    syncPhonePlayback(false);
  }
  // Static and animated layouts have different heights. Keep the chapter
  // under the reader when the system motion setting changes during a flight.
  if (motion) measureStage();
  if (inStory && oldFrame) {
    const rect = chapterAnchor(chapter).getBoundingClientRect();
    const offset = Math.min(inside, Math.max(0, rect.height - innerHeight));
    window.scrollTo({ top: scrollY + rect.top + offset, behavior: "instant" });
  }
  lastTick = undefined;
  invalidateGeometry();
}
function goTo(index, directLink = false) {
  const destination = clamp(index, 0, panels.length - 1);
  const target = chapterAnchor(destination);
  if (location.hash !== "#" + target.id)
    history.pushState(null, "", "#" + target.id);
  const shortcut =
    !preference.matches ||
    (directLink &&
      Math.abs(destination - (worldPosition ?? destination)) > 1.01);
  if (shortcut) resetTravel = true;
  target.scrollIntoView({
    behavior: shortcut ? "instant" : "smooth",
    block: "start",
  });
}
function stepChapter(direction) {
  if (flightView.from !== flightView.to && direction !== travelDirection) {
    goTo(direction < 0 ? flightView.from : flightView.to);
    return;
  }
  const at = ribbon
    ? Math.round(positionAtScroll(window.scrollY))
    : Math.max(0, activeChapter);
  goTo(at + direction);
}
document.addEventListener("click", (event) => {
  if (!stage.isConnected) return;
  const link = event.target.closest('a[href^="#"]');
  if (
    !link ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const index = panels.findIndex(
    (panel) => "#" + panel.dataset.panel === link.hash,
  );
  if (index < 0) return;
  event.preventDefault();
  if (activeChapter === 0 && (link === scrollCue || link === lightButton) &&
      preference.matches && ribbon && paintedLight?.chapter === 0) {
    travelDirection = 1;
    launchLight = { u: paintedLight.x / ribbon.width, v: paintedLight.y / ribbon.height, at: performance.now() };
  }
  goTo(index, true);
});
document.addEventListener("keydown", (event) => {
  if (!stage.isConnected) return;
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.repeat
  )
    return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  stepChapter(event.key === "ArrowRight" ? 1 : -1);
});
let contact;
stage.addEventListener(
  "touchstart",
  (event) => {
    const touch = event.touches[0];
    contact = null;
    if (event.touches.length !== 1 || event.target.closest(".phone-grip,a,button,summary,nav")) return;
    const index = activeChapter;
    const stop = index >= 0 ? chapterAnchor(index).getBoundingClientRect() : null;
    const atRest = stop && document.documentElement.classList.contains("motion") &&
      !stage.hasAttribute("data-crossing") && Math.abs(stop.top) < 3 && stop.height <= innerHeight + 3;
    contact = { x: touch.clientX, y: touch.clientY, page: atRest ? index : null,
      device: !!event.target.closest(".opening-product[data-metal]") };
  },
  { passive: true },
);
stage.addEventListener(
  "touchend",
  (event) => {
    const start = contact;
    contact = null;
    if (!start || event.touches.length) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
    if (Math.abs(dx) > 72 && Math.abs(dx) > 2.4 * Math.abs(dy)) {
      if (!start.device) stepChapter(dx < 0 ? 1 : -1);
      return;
    }
    // Let the browser pan during the gesture. A deliberate short swipe from a
    // settled page should finish at its neighbour, even when released slowly.
    if (start.page === null || Math.abs(dy) < Math.min(96, innerHeight * .14) ||
        Math.abs(dy) < 1.7 * Math.abs(dx)) return;
    const next = start.page + (dy < 0 ? 1 : -1);
    if (next >= 0 && next < panels.length) requestAnimationFrame(() => {
      chapterAnchor(next).scrollIntoView({ behavior: "smooth", block: "start" });
    });
  },
  { passive: true },
);
stage.addEventListener(
  "touchcancel",
  () => {
    contact = undefined;
  },
  { passive: true },
);
for (const type of ["pointermove", "pointerdown"]) {
  stage.addEventListener(
    type,
    (event) => {
      if (!event.isPrimary || !preference.matches || !ribbon) return;
      if (event.target.closest(".opening-product[data-metal],.phone-dock,button,a,summary,nav")) {
        ribbonPointer = undefined;
        return;
      }
      const now = performance.now();
      ribbonPointer = { x: event.clientX, y: event.clientY, at: now };
      const x = event.clientX + cameraX;
      if (
        type === "pointerdown" &&
        Math.abs(sampleWave(ribbon.main, x) - event.clientY) < 96
      ) {
        scatterLight(
          { x, y: event.clientY },
          flightColours[Math.max(0, activeChapter)],
          now,
          22,
        );
      }
    },
    { passive: true },
  );
}
stage.addEventListener("pointerleave", () => {
  ribbonPointer = undefined;
});
function restoreReadingPosition() {
  resetTravel = true;
  requestDraw();
}
window.addEventListener("pageshow", restoreReadingPosition);
window.addEventListener("hashchange", restoreReadingPosition);
window.addEventListener("popstate", restoreReadingPosition);
stage.addEventListener("focusin", (event) => {
  const panel = event.target.closest("[data-panel]");
  if (!panel || !document.documentElement.classList.contains("motion")) return;
  const index = panels.indexOf(panel);
  const stop = chapterAnchor(index).getBoundingClientRect();
  const bounds = panel.getBoundingClientRect();
  const focus = event.target.getBoundingClientRect();
  const height = camera.clientHeight;
  // With a short viewport the focused link can be below the chapter's fold.
  const lower = focus.bottom - bounds.top - height + 12;
  const upper = Math.max(
    lower,
    focus.top - bounds.top - mast.offsetHeight - 12,
  );
  const inside = clamp(
    clamp(-stop.top, lower, upper),
    0,
    Math.max(0, bounds.height - height),
  );
  const shift = stop.top + inside;
  if (Math.abs(shift) > 1 || !panel.hasAttribute("data-in-view")) {
    resetTravel = true;
    window.scrollTo({ top: window.scrollY + shift, behavior: "instant" });
    requestDraw();
  }
});
window.addEventListener("scroll", requestDraw, { passive: true });
window.addEventListener("resize", invalidateGeometry);
preference.addEventListener("change", changeMode);
const layoutObserver = new ResizeObserver(invalidateGeometry);
for (const panel of panels)
  layoutObserver.observe(panel, { box: "border-box" });
layoutObserver.observe(camera);
new IntersectionObserver(([entry]) => {
  stageVisible = entry.isIntersecting;
  if (stageVisible) requestDraw();
}).observe(stage);
document.addEventListener("visibilitychange", () => {
  lastTick = undefined;
  if (document.hidden) {
    cancelAnimationFrame(frame);
    frame = 0;
  } else requestDraw();
});
window.addEventListener("pagehide", () => {
  syncPhonePlayback(false);
  cancelAnimationFrame(frame);
  frame = 0;
  lastTick = undefined;
});
document.fonts?.ready.then(invalidateGeometry);
changeMode();
mountOpeningDevices(panels[0]);
