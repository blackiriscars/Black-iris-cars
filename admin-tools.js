import {moneyMetrics, usage, serviceDates, firstPlates, wwNumbers, normalizeWW, saveProfile, wwVehicle} from "./comparison.mjs?v=2";
import {
  doc,
  collection,
  onSnapshot,
  runTransaction,
  Timestamp,
} from "./dell.mjs?v=roles6";

const $ = (id) => document.getElementById(id),
  val = (id) => $(id).value;
const esc = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const DAY = 86400000,
  ms = (x) => new Date(x).getTime(),
  days = (b) => Math.max(1, Math.ceil((ms(b.end) - ms(b.start)) / DAY));
const total = (b) =>
  days(b) * Number(b.price || 0) + Number(b.extraAmount || 0);
const due = (b) =>
  b.restPaid
    ? 0
    : Math.max(
        0,
        Math.round((total(b) - Number(b.amountReceived || 0)) * 100) / 100,
      );
const money = (n) =>
  Number(n).toLocaleString("en-GB", { maximumFractionDigits: 2 }) + " DH";
const local = (d) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const now = () => local(new Date()),
  today = () => now().slice(0, 10);
function shift(date, n) {
  const d = new Date(date + "T12:00");
  d.setDate(d.getDate() + n);
  return local(d).slice(0, 10);
}
const fmt = (s) =>
  s
    ? new Date(s).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
// Legacy descriptions are lookup aliases only. Never render them as labels.
const models = [
  "Dacia Sandero · White",
  "Dacia Logan · Black",
  "Dacia Logan · Dark grey",
  "Dacia Logan · Light grey",
  "Renault Clio 5 · Metal grey",
  "Renault Clio 5 · Nardo grey",
  "Renault Clio 5 · White",
  "Renault Clio 5 · Black",
  "Peugeot 208 · Grey",
  "Peugeot 208 · Black",
  "Hyundai i20 · White",
];
// Retain the same IDs so old tasks and rentals stay linked.
const shortNames = [
  "sandero",
  "logan",
  "logan",
  "logan",
  "clio",
  "clio",
  "clio",
  "clio",
  "P208",
  "P208",
  "i20",
];
const originalIds = models.map((_, i) => "iris" + i);
let cars = [...originalIds],
  additions = new Map(),
  temporary = new Map(),
  removed = new Set();
// The complete directory resolves history. Pickers and planning use the working fleet.
const activeCars = () => cars.filter((id) => !removed.has(id));
const returned = (b) => !!b.returned || ms(b.end) <= Date.now();
const endOf = (b) => (b.actualEnd && b.actualEnd < b.end ? b.actualEnd : b.end);
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function base64(a) {
  let s = "";
  for (const x of a) s += String.fromCharCode(x);
  return btoa(s);
}
const encoder = new TextEncoder();
async function hash(s) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(s))),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}
let key,
  plates = [];
const setupDigest = "07b1cae81115b23ccce693c266ad50fdfeef4b72ca66986a4b9b9477b965e09a";
async function unlock(text) {
  if ((await hash(text.trim())) !== setupDigest)
    throw Error("Unrecognized saved settings.");
  const setup = JSON.parse(text);
  key = await crypto.subtle.importKey(
    "raw",
    bytes(setup.key),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  plates = setup.plates;
}
function requireKey() {
  if (!key) throw Error("Private notes are locked on this device.");
}
async function seal(data) {
  requireKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(JSON.stringify(data)),
  );
  return base64(iv) + "." + base64(new Uint8Array(cipher));
}
async function unseal(text) {
  const [iv, body] = text.split(".");
  return JSON.parse(
    new TextDecoder().decode(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: bytes(iv) },
        key,
        bytes(body),
      ),
    ),
  );
}
const legacyModel = (id) =>
  additions.get(id)?.label || models[originalIds.indexOf(id)] || "";
const permanentPlate = id => {
  const raw = additions.get(id)?.plate || plates[originalIds.indexOf(id)] || "";
  return /^\d{6}$/.test(raw) ? "" : raw;
};
const plate = id => permanentPlate(id) || (additions.has(id) ? temporary.get(id) : "") || "";
const carLabel = (id) =>
  additions.get(id)?.label || shortNames[originalIds.indexOf(id)] || "";
const name = (id) => [carLabel(id), plate(id)].filter(Boolean).join(" ");

const vehicleLabel = (id, fallback = "") =>
  '<span class="plateLabel"><b>' +
  esc(name(id) || fallback || "Unassigned") +
  "</b></span>";
const numbers = (value) => String(value || "").match(/(?<!\d)\d{5}(?!\d)/g) || [];
const serial = (p) => p.split("-")[0];
const normalizePlate = (text) =>
  String(text || "")
    .trim()
    .toUpperCase()
    .replace(/[ _–—-]+/g, "-")
    .replace(/^(\d+)([A-Z])(\d+)$/, "$1-$2-$3");
const compact = (text) => normalizePlate(text).replaceAll("-", "");
// The owner's initial link supplies only plate numbers. Validate their order
// before using them with the existing vehicle IDs. No customer data or keys.
async function validOriginal(codes) {
  return (
    Array.isArray(codes) &&
    codes.length === originalIds.length &&
    codes.every((c) => typeof c === "string" && /^\d{5}$/.test(c)) &&
    (await hash(codes.join(","))) ===
      "7a9787b691fd37e358683b2df431a4e5e01b36242cdc22c47e2fa8dc04c6d3b6"
  );
}

// Verify the entire roster before assigning model slots. Never guess a model
// from a partial set, or publish a list of individual plates.
const rosterFingerprint =
  "dee0efd6e43c31c66e279cf2d4deaa658ab265bd1b06b432e7c492d2769ef517";
const modelOrder = [9, 4, 2, 3, 6, 5, 7, 8, 0, 1, 10];
async function recognizeRoster(bookings) {
  if (plates.length) return;
  const frequency = new Map();
  for (const b of bookings)
    for (const code of numbers(b.carName))
      frequency.set(code, (frequency.get(code) || 0) + 1);
  const sorted = [...frequency.keys()].sort(
    (a, b) => frequency.get(b) - frequency.get(a),
  );
  if (sorted.length < originalIds.length) return;
  const main = sorted.slice(0, originalIds.length);
  const candidates = [main];
  // A typo or a former vehicle can displace a low-frequency plate.
  for (const spare of sorted.slice(
    originalIds.length,
    originalIds.length + 10,
  )) {
    for (const i of main.keys())
      candidates.push(main.map((n, j) => (i === j ? spare : n)));
  }
  for (const candidate of candidates) {
    candidate.sort();
    if ((await hash(candidate.join(","))) === rosterFingerprint) {
      if (!key) plates = modelOrder.map((i) => candidate[i] + "-T-1");
      return;
    }
  }
}
// Some pre-registration records have just a colour description, or a plate
// typed with spaces or underscores. Only assign an ID for a unique match.
function legacyId(text) {
  const kind = shortModel(text);
  const color = text.replace(/gray/g, "grey").replace(/[-_]+/g, " ");
  const make = text.match(/\b(dacia|renault|peugeot|hyundai)\b/)?.[1];
  if (!kind && !make) return "";
  const matches = originalIds.filter((id, i) => {
    if (
      kind
        ? shortNames[i] !== kind
        : !models[i].toLowerCase().startsWith(make + " ")
    )
      return false;
    const shade = models[i].split(" · ")[1].toLowerCase();
    return (
      color.includes(shade) ||
      (shade.includes(" ") && color.includes(shade.split(" ")[0]))
    );
  });
  return matches.length === 1 ? matches[0] : "";
}
function shortModel(text) {
  if (/sandero/i.test(text)) return "sandero";
  if (/logan/i.test(text)) return "logan";
  if (/clio/i.test(text)) return "clio";
  if (/208/.test(text.replace(/\d{5}/g, ""))) return "P208";
  if (/i\s*20/i.test(text)) return "i20";
  return "";
}
function vehicleParts(b) {
  const id = identify(b);
  if (id) return [carLabel(id), plate(id)];
  const text = String(b.carName || "").trim();
  if (wwNumbers(text).length) return [text, ""];
  const plateText = text.match(
    /\d{5}(?:[\s_-]*[A-Za-z\u0621-\u064A][\s_-]*\d{1,3})?/,
  );
  const label = shortModel(text);
  if (label || plateText)
    return [
      label || text.replace(plateText[0], "").trim(),
      plateText ? normalizePlate(plateText[0]) : "",
    ];
  return [text, ""];
}
const bookingName = (b) =>
  vehicleParts(b).filter(Boolean).join(" ") || "Unassigned";
function identify(b, allowBare = true) {
  const text = String(b.carName || "")
    .trim()
    .toLowerCase();
  const ww = wwNumbers(text, allowBare);
  if (ww.length) {
    // Keep an explicit assignment. Do not guess from a model, colour or
    // fragment of an unlinked temporary number.
    if (cars.includes(b.vehicle)) return b.vehicle;
    if (ww.length !== 1 || numbers(text).length) return "";
    const linked = cars.filter(id => temporary.get(id) === ww[0]);
    return linked.length === 1 ? linked[0] : "";
  }
  const codes = numbers(text);
  const hits = cars.filter((id) => {
    const p = plate(id);
    if (!p) return false;
    const code = serial(p);
    return /^\d{5}$/.test(code)
      ? codes.includes(code)
      : compact(text).includes(compact(p));
  });
  if (hits.length === 1) return hits[0];
  if (cars.includes(b.vehicle)) return b.vehicle;
  if (hits.length > 1) return "";
  const matches = cars.filter((id) => legacyModel(id).toLowerCase() === text);
  return matches.length === 1
    ? matches[0]
    : codes.length
      ? ""
      : legacyId(text);
}
const linked = (record, text) =>
  identify({ vehicle: record.vehicle, carName: record.carName || text }, Boolean(record.carName));
function matchesBooking(b, query) {
  const id = identify(b);
  const words = [
    b.clientName,
    b.contractNumber,
    b.carName,
    temporary.get(id),
    name(id),
    legacyModel(id),
    b.agent,
    b.location,
    b.depositMethod,
  ]
    .join(" ")
    .toLowerCase();
  if (words.includes(query)) return true;
  // Accept the different ways a plate can be typed, and let additional
  // words narrow the results (e.g. the plate and a client name).
  const normalized = query.replace(/(\d{5})[\s_-]*t[\s_-]*1\b/g, "$1");
  return normalized.split(/\s+/).every((word) => words.includes(word));
}
const sum = (rows, fn) => rows.reduce((a, b) => a + Number(fn(b) || 0), 0);
// Half-open intervals let the next customer collect at the exact return time.
const overlaps = (a, b, c, d) => ms(a) < ms(d) && ms(b) > ms(c);
const remindersDue = (tasks) => {
  const limit = shift(today(), 10);
  return tasks
    .filter(
      (t) =>
        t.status !== "done" && t.dueDate && t.dueDate.slice(0, 10) <= limit,
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
};
const alertError = (e) => alert(e.message || e);
const safe =
  (fn) =>
  async (...a) => {
    try {
      await fn(...a);
    } catch (e) {
      alertError(e);
    }
  };
const options = (blank = "Choose vehicle", keep = "") =>
  '<option value="">' +
  blank +
  "</option>" +
  cars
    .filter((id) => !removed.has(id) || id === keep)
    .map(
      (id) => '<option value="' + esc(id) + '">' + esc(name(id)) + "</option>",
    )
    .join("");
const labels = {
  plan: "Planning",
  garage: "My vehicles",
  compare: "Compare vehicles",
  alerts: "Notifications",
};
export function install(db, state, refresh, refreshVehicleLists, refreshClock, recordMoney) {
  let dayOffset = 0,
    privateInfo = {},
    current = "",
    period = "all",
    anchor = today(),
    planCar = "",
    checkDates = false,
    pickup = "",
    dropoff = "",
    metric = moneyMetrics[0],
    starts = new Map(),
    lastEdit = "",
    editingVersion = "",
    ready = false,
    vehicles,
    unsubscribe,
    vehicleIssue = "",
    generation = 0;
  const info = (b) => privateInfo[b.privateBox] || {};
  const rentalLabel = (b) => vehicleLabel("", bookingName(b));
  const source = () => state().bookings;
  const tasks = () => state().tasks;
  const buttons = (action, title, id = "", cls = "") =>
    '<button type="button" aria-label="' +
    esc(
      (action === "move" && Number(id)
        ? Number(id) > 0
          ? "Next"
          : "Previous"
        : null) ||
        { alerts: "Notifications" }[id] ||
        (action === "bookFree" ? "Book " + name(id) : title)
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
    ) +
    '" class="irisBtn ' +
    cls +
    '" data-do="' +
    action +
    '" data-id="' +
    esc(id) +
    '">' +
    title +
    "</button>";
  const panel = (title, body) =>
    '<section class="irisPanel"><h3>' + title + "</h3>" + body + "</section>";

  const loaded = new Set();
  const synced = () =>
    ["vehicles", "tasks", "bookings"].every((section) => loaded.has(section));
  const ops = $("irisOps"),
    root = $("view-tools");
  function selectVehicle(id, value = "", keepHistorical = false) {
    const picker = $(id);
    const blank = {
      irisFilter: "All vehicles",
      irisTask: "Personal reminder",
      irisExpense: "General expense",
    }[id];
    picker.innerHTML = options(blank, keepHistorical ? value : "");
    picker.value =
      value && (keepHistorical || !removed.has(value)) ? value : "";
  }
  function selectors() {
    for (const id of ["irisCar", "irisFilter", "irisTask", "irisExpense"]) {
      const editing =
        (id === "irisCar" && val("editMemoId")) ||
        (id === "irisTask" && val("editingServiceId"));
      selectVehicle(id, val(id), !!editing);
    }
  }
  selectors();
  $("irisCar").onchange = () => {
    $("memoCar").value = name(val("irisCar"));
  };
  $("irisFilter").onchange =
    $("irisPaid").onchange =
    $("irisDate").onchange =
      refresh;
  const form = $("bookingMemoForm");
  function quote() {
    const b = {
      start: val("memoStart"),
      end: val("memoEnd"),
      price: val("memoPrice"),
      amountReceived: val("memoReceived"),
      extraAmount: val("memoExtraAmount"),
      restPaid: source().find((x) => x.id === val("editMemoId"))?.restPaid,
    };
    $("irisBalance").textContent =
      b.end > b.start && b.start
        ? days(b) +
          (days(b) === 1 ? " day • " : " days • ") +
          money(total(b)) +
          " • " +
          money(due(b)) +
          " due"
        : "Choose pickup and return";
    if (document.activeElement !== $("irisTotal"))
      $("irisTotal").value =
        b.start && b.end > b.start ? total(b).toFixed(2) : "";
  }
  $("irisTotal").oninput = () => {
    const b = { start: val("memoStart"), end: val("memoEnd") };
    if (b.start && b.end > b.start && val("irisTotal"))
      $("memoPrice").value =
        (Number(val("irisTotal")) - Number(val("memoExtraAmount"))) / days(b);
  };
  form.addEventListener("input", () => {
    $("bookingEditor").classList.add("hasDraft");
    quote();
  });
  form.addEventListener("reset", () => {
    lastEdit = "";
    selectVehicle("irisCar");
    $("unassignedName").textContent = "";
    $("bookingTitle").textContent = "New booking";
    $("bookingEditor").classList.remove("hasDraft");
    $("bookingEditor").open = false;
    setTimeout(quote);
  });
  function go(page) {
    if(window.irisAllowed && !window.irisAllowed(page))return;
    window.loadSectionData?.(page);
    // A legacy installation may have no saved original roster. Only the
    // verified full set of historical plates can restore its mapping.
    if (["garage","plan"].includes(page) && loaded.has("vehicles") && !plates.length)
      window.loadSectionData("bookingHistory");
    current = page;
    if (page === "plan") {
      anchor = today();
      planCar = "";
      checkDates = false;
      pickup = "";
      dropoff = "";
    }

    switchTab(labels[page] ? "tools" : page);
    if (labels[page]) {
      $("desktopTitle").textContent = labels[page];
      document
        .querySelectorAll('[data-do="go"][data-id="' + page + '"]')
        .forEach((el) => el.classList.add("active"));
    }
    root.innerHTML = "";
    root.parentElement.scrollTop = 0;
    draw();
  }
  function open(id) {
    openBookingModal(id);
  }
  function start(id = "", a = "", b = "") {
    if (
      $("bookingEditor").classList.contains("hasDraft") &&
      !confirm("Discard the unfinished booking form?")
    )
      return;
    resetMemoForm();
    go("bookings");
    $("irisCar").value = id;
    $("memoCar").value = name(id);
    $("memoStart").value = a;
    $("memoEnd").value = b;
    quote();
    if (id || a || b) $("bookingEditor").classList.add("hasDraft");
    $("bookingEditor").open = true;
    $("bookingTitle").textContent = lastEdit ? "Edit booking" : "New booking";
    root.parentElement.scrollTop = 0;
  }
  function conflicts(id, a, b, skip) {
    return (
      source().some(
        (x) =>
          x.id !== skip &&
          !returned(x) &&
          identify(x) === id &&
          overlaps(a, b, x.start, x.end),
      ) ||
      tasks().some(
        (t) =>
          t.status !== "done" &&
          t.until &&
          linked(t, t.description) === id &&
          overlaps(a, b, t.dueDate, t.until),
      )
    );
  }
  const unresolved = () => source().filter((b) => !returned(b) && !identify(b));
  function waiting() {
    return (
      '<p class="quiet">' + esc(vehicleIssue || "Loading your data…") + "</p>"
    );
  }
  function schedule(day) {
    const events = [];
    for (const b of source()) {
      if (returned(b)) continue;
      for (const type of ["start", "end"])
        if (b[type]?.startsWith(day)) events.push({ b, type, time: b[type] });
    }
    return (
      events
        .sort((a, b) => a.time.localeCompare(b.time))
        .map(({ b, type, time }) => {
          const out = type === "start";
          const label = out ? "Pickup" : "Return";
          const balance = due(b);
          return buttons(
            "open",
            '<span class="clock"><b>' +
              esc(time.slice(11, 16)) +
              '</b><small class="' +
              type +
              '">' +
              label +
              "</small></span>" +
              '<span class="trip">' +
              rentalLabel(b) +
              '<span class="place">' +
              esc([b.clientName, b.location].filter(Boolean).join(" · ")) +
              "</span></span>" +
              '<span class="tripDue">' +
              (balance
                ? money(balance) + "<small>due</small>"
                : '<i class="fas fa-chevron-right"></i>') +
              "</span>",
            b.id,
            "event",
          );
        })
        .join("") ||
      '<div class="noTrips"><i class="far fa-calendar-check"></i><strong>No pickups or returns</strong><span>Nothing scheduled for ' +
        (dayOffset ? "tomorrow" : "today") +
        ".</span></div>"
    );
  }
  const taskList = () => !window.irisAllowed || window.irisAllowed("service") ? remindersDue(tasks()) : [];
  function alerts() {
    const list = taskList();
    const heading =
      '<div class="reminderHeading" style="flex-wrap:wrap">' +
      buttons("phoneSettings", '<i class="fas fa-mobile-alt"></i> Phone alerts') +
      (!window.irisTaskCan || window.irisTaskCan("add") ? buttons("go", "＋ Task", "service", "primary") : "") +
      '</div><p class="text-sm text-gray-500 mb-3">Next 10 days & overdue</p>';
    if (!loaded.has("tasks")) return heading + waiting();
    if (!list.length)
      return (
        heading +
        '<div class="noTrips irisPanel"><i class="far fa-bell"></i><strong>You’re up to date</strong>No reminders due in the next 10 days.</div>'
      );
    const date = today(),
      currentTime = Date.now();
    return (
      heading +
      '<section class="reminderList">' +
      list
        .map((t) => {
          const dueDay = t.dueDate.slice(0, 10),
            delta = Math.round((ms(dueDay) - ms(date)) / DAY);
          const late = ms(t.dueDate) < currentTime;
          const label = late
            ? "Overdue"
            : delta === 0
              ? "Today"
              : delta === 1
                ? "Tomorrow"
                : "In " + delta + " days";
          const tone =
            late || delta === 0 ? "urgent" : delta <= 2 ? "soon" : "later";
          const car = name(linked(t, t.description));
          const day = new Date(t.dueDate).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year:
              date.slice(0, 4) !== dueDay.slice(0, 4) ? "numeric" : undefined,
          });
          const time = new Date(t.dueDate).toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          });
          return buttons(
            "task",
            '<span class="dueClock"><b>' +
              esc(time) +
              "</b><small>" +
              esc(day) +
              "</small></span>" +
              '<span class="reminderText"><small>' +
              label +
              "</small><b>" +
              esc(t.description || "Reminder") +
              "</b>" +
              (car ? "<span>" + esc(car) + "</span>" : "") +
              '</span><i class="fas fa-chevron-right" aria-hidden="true"></i>',
            t.id,
            "reminder " + tone,
          );
        })
        .join("") +
      "</section>"
    );
  }

  function dashboard() {
    const date = shift(today(), dayOffset);
    const day = new Date(date + "T12:00").toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const badge = taskList().length;
    document
      .querySelectorAll(".bell-count")
      .forEach((el) => (el.textContent = badge || ""));
    ops.innerHTML =
      '<div class="heroRow"><div><div class="eyebrow">Daily schedule</div><h1>' +
      day +
      "</h1></div>" +
      buttons("new", '<i class="fas fa-plus"></i> Booking', "", "primary") +
      "</div>" +
      '<div class="homeActions">' +
      buttons("go", '<i class="far fa-calendar-alt"></i> Planning', "plan") +
      "</div>" +
      '<section class="agenda"><div class="segment">' +
      [0, 1]
        .map((n) =>
          buttons(
            "day",
            n ? "Tomorrow" : "Today",
            String(n),
            n === dayOffset ? "chosen" : "",
          ),
        )
        .join("") +
      "</div>" +
      (loaded.has("bookings")
        ? schedule(date)
        : '<p class="quiet">Loading bookings…</p>') +
      "</section>" +
      (badge
        ? buttons(
            "go",
            '<i class="far fa-bell"></i> ' +
              badge +
              " reminder" +
              (badge === 1 ? "" : "s") +
              ' <i class="fas fa-chevron-right"></i>',
            "alerts",
            "notice",
          )
        : "");
  }

  const shortDate = (s) =>
    new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const time = (s) => s.slice(11, 16);
  function dayDefaults() {
    const startTime =
      anchor === today() && now().slice(11) > "10:00"
        ? now().slice(11)
        : "10:00";
    return [anchor + "T" + startTime, shift(anchor, 1) + "T" + startTime];
  }
  function bookingEnd(b) {
    // A manual return can free a car before the scheduled time. Some older
    // records have just the return flag and no timestamp.
    if (b.returned && !b.actualEnd && b.end > now()) return now();
    return endOf(b);
  }
  function busyPeriod(from, until) {
    const busy = new Map(),
      unmatched = [];
    function block(id, entry) {
      if (!busy.has(id) || entry.start < busy.get(id).start)
        busy.set(id, entry);
    }
    for (const b of source()) {
      const end = bookingEnd(b);
      if (end <= b.start || !overlaps(from, until, b.start, end)) continue;
      const id = identify(b);
      if (!id) unmatched.push(b);
      else
        block(id, {
          action: "open",
          title: "Booked",
          start: b.start,
          end,
          ref: b.id,
        });
    }
    for (const t of tasks()) {
      if (
        t.status === "done" ||
        !t.until ||
        !overlaps(from, until, t.dueDate, t.until)
      )
        continue;
      const id = linked(t, t.description);
      if (id)
        block(id, {
          action: "task",
          title: "Maintenance",
          start: t.dueDate,
          end: t.until,
          ref: t.id,
        });
    }
    return { busy, unmatched };
  }
  function planningInterval() {
    return checkDates
      ? [pickup, dropoff]
      : [anchor + "T00:00", shift(anchor, 1) + "T00:00"];
  }
  function availability() {
    if (!synced() || vehicleIssue) return waiting();
    const [from, until] = planningInterval();
    if (from && from.slice(0,10)<today() && !window.requireHistory('bookingHistory')) return waiting();
    if (!Number.isFinite(ms(from)) || !Number.isFinite(ms(until)))
      return '<p class="rangeError">Choose pickup and return dates and times.</p>';
    if (ms(from) >= ms(until))
      return '<p class="rangeError">Return must be after pickup.</p>';
    const { busy, unmatched } = busyPeriod(from, until);
    const fleet = activeCars().filter(
      (id) => checkDates || !planCar || planCar === id,
    );
    const uncertain = unmatched.length > 0;
    const free = fleet.filter((id) => !busy.has(id) && plate(id));
    const alert = uncertain
      ? buttons(
          "unmatched",
          unmatched.length +
            " rental" +
            (unmatched.length === 1 ? " has" : "s have") +
            " an unknown car · Review",
          "",
          "notice",
        )
      : "";
    const title = uncertain
      ? "Check before booking"
      : checkDates
        ? "Free for the whole period"
        : "Free all day";
    const cards = free
      .map((id) =>
        window.irisCanBook === false ? '<div class="irisBtn freeCar" style="cursor:default">' + vehicleLabel(id) + "</div>" :
        buttons(
          "bookFree",
          vehicleLabel(id) +
            '<span class="reserve" aria-hidden="true"><i class="fas fa-plus"></i>' +
            (checkDates ? " Book" : "") +
            "</span>",
          id,
          "freeCar",
        ),
      )
      .join("");
    const summary =
      '<section class="freeGroup' +
      (uncertain ? " uncertain" : "") +
      '"><h3><i class="far fa-check-circle"></i> ' +
      title +
      " <span>" +
      free.length +
      "</span></h3>" +
      (free.length
        ? '<div class="freeGrid">' + cards + "</div>"
        : '<p class="quiet">' +
          (fleet.length
            ? "No cars free for the full period."
            : "No cars in My vehicles.") +
          "</p>") +
      "</section>";
    const rows = checkDates
      ? fleet
          .filter((id) => busy.has(id))
          .map((id) => {
            const b = busy.get(id);
            return buttons(
              b.action,
              '<span class="planText">' +
                vehicleLabel(id) +
                "<small>" +
                b.title +
                " · " +
                fmt(b.start) +
                " – " +
                fmt(b.end) +
                '</small></span><i class="fas fa-chevron-right"></i>',
              b.ref,
              "blockedCar",
            );
          })
      : [];
    return (
      alert +
      summary +
      (rows.length
        ? '<details class="setup busyList"><summary>Unavailable · ' +
          rows.length +
          "</summary>" +
          rows.join("") +
          "</details>"
        : "")
    );
  }
  function dateCheck() {
    const fields = (title, id, value) =>
      "<fieldset><legend>" +
      title +
      '</legend><div class="rangeFields"><input aria-label="' +
      title +
      ' date" id="' +
      id +
      'Date" type="date" value="' +
      esc(value.split("T")[0]) +
      '" required><input aria-label="' +
      title +
      ' time" id="' +
      id +
      'Time" type="time" value="' +
      esc(value.split("T")[1] || "") +
      '" required></div></fieldset>';
    return (
      '<div class="weekCard rangeForm">' +
      fields("Pickup", "pickup", pickup) +
      fields("Return", "dropoff", dropoff) +
      "</div>" +
      '<div id="availabilityResults" aria-live="polite">' +
      availability() +
      "</div>"
    );
  }
  function updateRange(e) {
    if (!e.target.closest(".rangeForm")) return;
    const previous = pickup;
    pickup = val("pickupDate") + "T" + val("pickupTime");
    if (
      e.target.id === "pickupDate" &&
      val("pickupDate") &&
      val("dropoffDate") &&
      val("pickupDate") > val("dropoffDate")
    ) {
      const span = (ms(val("dropoffDate")) - ms(previous.slice(0, 10))) / DAY;
      $("dropoffDate").value = shift(val("pickupDate"), span > 0 ? span : 1);
    }
    dropoff = val("dropoffDate") + "T" + val("dropoffTime");
    $("availabilityResults").innerHTML = availability();
  }
  root.addEventListener("input", updateRange);
  root.addEventListener("change", updateRange);
  function planning() {
    const tabs =
      '<div class="segment planModes">' +
      buttons("planMode", "Day plan", "day", checkDates ? "" : "chosen") +
      buttons(
        "planMode",
        "Check availability",
        "dates",
        checkDates ? "chosen" : "",
      ) +
      "</div>";
    return tabs + (checkDates ? dateCheck() : dayPlan());
  }
  function dayPlan() {
    // One selected day, with a week of dates visible even on narrow screens.
    const monday = shift(
      anchor,
      -((new Date(anchor + "T12:00").getDay() + 6) % 7),
    );
    const week = Array.from({ length: 7 }, (_, i) => shift(monday, i));
    const dates = week
      .map((d) =>
        buttons(
          "pickDate",
          "<small>" +
            new Date(d + "T12:00").toLocaleDateString("en-GB", {
              weekday: "short",
            }) +
            "</small><b>" +
            Number(d.slice(-2)) +
            "</b>",
          d,
          (d === anchor ? "picked " : "") + (d === today() ? "today" : ""),
        ),
      )
      .join("");
    const head =
      '<section class="weekCard"><div class="weekHead">' +
      buttons("move", '<i class="fas fa-chevron-left"></i>', "-7") +
      '<input id="anchor" aria-label="Planning date" type="date" value="' +
      anchor +
      '">' +
      buttons("move", '<i class="fas fa-chevron-right"></i>', "7") +
      buttons("move", "Today", "0") +
      '</div><div class="weekDays">' +
      dates +
      "</div></section>" +
      '<div class="planChoices"><select id="planCar" aria-label="Filter by vehicle">' +
      options("All vehicles") +
      "</select>" +
      buttons("planBooking", "＋ Booking", "", "primary") +
      "</div>";
    if (!synced() || (anchor<today() && !window.requireHistory('bookingHistory'))) return head + waiting();
    const begin = anchor + "T00:00",
      end = shift(anchor, 1) + "T00:00";
    const groups = {
      Returns: [],
      Pickups: [],
      "On rent all day": [],
      Maintenance: [],
    };
    for (const b of source()) {
      const until = bookingEnd(b),
        id = identify(b);
      if (planCar && planCar !== id) continue;
      if (
        until <= b.start ||
        (!overlaps(begin, end, b.start, until) && until !== begin)
      )
        continue;
      const starts = b.start.startsWith(anchor),
        ends = until.startsWith(anchor);
      const type = starts ? "Pickups" : ends ? "Returns" : "On rent all day";
      const caption = starts ? time(b.start) : ends ? time(until) : "All day";
      const sub =
        starts || !ends
          ? "Return " + (ends ? "" : shortDate(until) + " · ") + time(until)
          : "Pickup " + shortDate(b.start) + " · " + time(b.start);
      const complete = returned(b);
      const status = complete
        ? "Returned"
        : starts
          ? "Pickup"
          : ends
            ? "Return"
            : "Rented";
      const content =
        '<span class="planTime"><b>' +
        esc(caption) +
        '</b><small class="' +
        (complete ? "done" : starts ? "start" : "end") +
        '">' +
        status +
        "</small></span>" +
        '<span class="planText">' +
        rentalLabel(b) +
        '<span translate="no">' +
        esc([b.clientName, b.location].filter(Boolean).join(" · ")) +
        "</span><small>" +
        esc(sub) +
        '</small></span><i class="fas fa-chevron-right"></i>';
      groups[type].push({
        when: starts ? b.start : until,
        html: buttons("open", content, b.id, "planEntry"),
      });
    }
    for (const t of tasks()) {
      const id = linked(t, t.description);
      if (
        !id ||
        !t.until ||
        t.status === "done" ||
        (planCar && planCar !== id) ||
        !overlaps(begin, end, t.dueDate, t.until)
      )
        continue;
      groups.Maintenance.push({
        when: t.dueDate,
        html: buttons(
          "task",
          '<span class="planText">' +
            vehicleLabel(id) +
            "<span>" +
            esc(t.description) +
            "</span><small>" +
            fmt(t.dueDate) +
            " – " +
            fmt(t.until) +
            "</small></span>",
          t.id,
          "planEntry maintenance",
        ),
      });
    }
    const rows = Object.entries(groups)
      .filter(([, items]) => items.length)
      .map(
        ([title, items]) =>
          '<section class="planGroup"><h3>' +
          title +
          "</h3>" +
          items
            .sort((a, b) => a.when.localeCompare(b.when))
            .map((e) => e.html)
            .join("") +
          "</section>",
      )
      .join("");
    return head + availability() + rows;
  }

  // On a brand new device, even a partial set of historical plates can
  // be compared immediately. Keep unknown plates separate from model IDs.
  function reportId(b) {
    const id = identify(b);
    if (id || plates.length || wwNumbers(b.carName).length) return id;
    const codes = numbers(b.carName);
    return codes.length === 1 ? "history-" + codes[0] : "";
  }
  const reportName = (id) =>
    id.startsWith("history-") ? id.slice(8) : name(id);
  function bookingGroups(include) {
    const groupFor = id => ({id, rentals:[], intervals:[]});
    const groups = new Map(cars.map(id => [id,groupFor(id)]));
    for (const b of source()) {
      const code = reportId(b);
      if (!code) continue;
      if (!groups.has(code)) groups.set(code,groupFor(code));
      const car = groups.get(code);
      if (!include || include(b.start)) car.rentals.push(b);
      car.intervals.push([b.start,endOf(b)]);
    }
    return groups;
  }
  function stats() {
    const all = period === "all";
    const include = (d) => all || d.startsWith(period);
    const start = all
      ? source().reduce(
          (earliest, b) =>
            b.start.slice(0, 10) < earliest ? b.start.slice(0, 10) : earliest,
          today(),
        )
      : period + "-01";
    const through = all
      ? source().reduce(
          (latest, b) =>
            endOf(b).slice(0, 10) > latest ? endOf(b).slice(0, 10) : latest,
          today(),
        )
      : "";
    const until = all
      ? shift(through, 1)
      : shift(
          start,
          new Date(+period.slice(0, 4), +period.slice(5), 0).getDate(),
        );
    const groups = bookingGroups(include);
    const withHistory = groups.size > cars.length;
    return [...groups.values()].flatMap(({id,rentals,intervals}) => {
      const daysInPeriod = usage(start,until,starts.get(id),intervals);
      if ((removed.has(id) || (withHistory && !plate(id))) &&
          !rentals.length && !daysInPeriod["Rental days"]) return [];
      const revenue = sum(rentals,total);
      return [{
        id, rentals,
        values: {
          "Cash received": sum(rentals,b => b.restPaid ? total(b) : Number(b.amountReceived || 0)),
          Revenue: revenue,
          "Balance due": sum(rentals,due),
          Bookings: rentals.length,
          ...daysInPeriod,
          "Daily rate": revenue / Math.max(1,sum(rentals,days)),
          "Future bookings": sum(rentals.filter(b => !returned(b) && b.start > now()),total),
        },
      }];
    });
  }
  const displayMetric = (k, n) =>
    n === null ? "&mdash;" : k === "Occupancy"
      ? n + "%"
      : ["Rental days", "Unused days", "Bookings"].includes(k)
        ? String(n)
        : money(n);
  document.addEventListener("click",e=>{
    const menu=root.querySelector("#vehicleMenu[open]");
    if(menu&&!menu.contains(e.target))menu.open=false;
  });
  root.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&$("vehicleMenu")?.open){
      $("vehicleMenu").open=false;
      $("vehicleMenu").querySelector("summary").focus();
    }
  });
  function reportsMenu() {
    const [title,...items] = ({
      fr:["Analyses","Évolution mensuelle","Comparer deux périodes","Par modèle"],
      ar:["التحليلات","التطور الشهري","مقارنة فترتين","حسب الطراز"]
    })[document.documentElement.lang] || ["Reports","Monthly history","Compare periods","By model"];
    return '<details class="setup" id="vehicleMenu" style="position:relative;margin:0;padding:0 10px;background:var(--teal)"><summary style="white-space:nowrap;color:white;display:flex;gap:7px;align-items:center;min-height:38px;padding:6px 0"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M1 1V15H15M3 11L7 6L10 8L15 2"/></svg>'+title+'</summary><div style="position:absolute;right:0;top:calc(100% + 7px);z-index:25;background:white;box-shadow:0 8px 28px #14283e26;border-radius:14px;padding:8px;width:min(240px,80vw);display:grid;gap:5px">'+
      items.map((label,i)=>buttons("vehicleReport",label,String(i))).join("")+'</div></details>';
  }
  function compare() {
    if (!window.requireHistory("bookingHistory") || !loaded.has("vehicles") || !loaded.has("bookings")) return waiting();
    const list = stats().sort((a,b) => (b.values[metric] ?? -1) - (a.values[metric] ?? -1));
    if (!list.length)
      return (
        '<p class="quiet">No vehicle records in this month.</p>' +
        buttons("allTime", "All time")
      );
    const highest = Math.max(
      1,
      ...list.map((car) => Math.abs(car.values[metric])),
    );
    const choices = Object.keys(list[0]?.values || {})
      .map(
        (k) =>
          '<option value="' + k + '" ' + (k === metric ? "selected" : "") + ">" + k + "</option>",
      )
      .join("");
    const missed = source().filter(
      (b) => !reportId(b) && (period === "all" || b.start.startsWith(period)),
    ).length;
    const chart = list
      .map(({ id, values, rentals }) => {
        const amount = values[metric];
        const caption =
          rentals.length === 1 ? "1 booking" : rentals.length + " bookings";
        return buttons(
          "breakdown",
          "<span>" +
            vehicleLabel(id, reportName(id)) +
            "<small>" +
            caption +
            "</small></span><strong>" +
            displayMetric(metric, amount) +
            '</strong><span class="meter"><i style="width:' +
            (Math.abs(amount) * 100) / highest +
            "%;background:" +
            (amount < 0 ? "#b44238" : "#117e75") +
            '"></i></span>',
          id,
          "bar",
        );
      })
      .join("");
    return (
      '<div class="reportPick"><label>Period<select id="range"><option value="all">All time</option><option value="month" ' +
      (period === "all" ? "" : "selected") +
      '>Month</option></select></label><label>Compare<select id="metric">' +
      choices +
      "</select></label></div>" +
      (period === "all"
        ? ""
        : '<input type="month" aria-label="Month" id="period" value="' +
          period +
          '">') +
      (vehicleIssue ? waiting() : "") +
      (missed
        ? buttons(
            "unmatched",
            missed +
              " unmatched booking" +
              (missed === 1 ? "" : "s") +
              " · Review",
            "",
            "notice",
          )
        : "") +
      '<p class="quiet">Tap a car to see its bookings.</p><div class="irisPanel comparison">' +
      chart +
      "</div>" +
      '<details class="setup"><summary>How totals are calculated</summary>Revenue includes the full rental price and extras, grouped by pickup date. Rental days count distinct calendar days, including partial days and future bookings. Rental days, occupancy and unused days start on the later of the period start and the vehicle’s first day in service. A dash means the vehicle was not yet in service.</details>'
    );
  }
  function breakdown(id) {
    const result = stats().find((car) => car.id === id);
    if (!result) return;
    const { rentals, values } = result;
    const rows = moneyMetrics
      .map(
        (k) =>
          "<div><span>" + k + "</span><b>" + money(values[k]) + "</b></div>",
      )
      .join("");
    detail(
      reportName(id),
      '<div class="carTotals">' +
        rows +
        "</div><h3>" +
        rentals.length +
        (rentals.length === 1 ? " booking" : " bookings") +
        "</h3>" +
        rentals
          .sort((a, b) => b.start.localeCompare(a.start))
          .map((b) =>
            buttons(
              "open",
              "<span>" +
                esc(b.clientName || "Booking") +
                "<small>" +
                new Date(b.start).toLocaleDateString("en-GB") +
                "</small></span><b>" +
                money(total(b)) +
                "</b>",
              b.id,
              "line",
            ),
          )
          .join(""),
    );
  }

  const canEditProfile = () => !window.irisAllowed && !window.irisOffline;
  const profile = id => ({date:starts.get(id) || "", ww:temporary.get(id) || "", permanent:permanentPlate(id)});
  const permanentField = (value = "") =>
    '<label><span>Permanent plate</span> <small>(optional)</small>' +
    '<input name="plate" placeholder="12345-T-1" maxlength="24" autocapitalize="characters" autocomplete="off" value="' + esc(value) + '"></label>';
  const wwField = (value = "", list = "") =>
    '<label><span>Temporary plate (WW)</span> <small>(optional)</small>' +
    '<input name="ww" placeholder="999999 or 999999WW" maxlength="18" autocapitalize="characters" autocomplete="off" ' +
    (list ? 'list="' + list + '" ' : '') + 'value="' + esc(value) + '"></label>';
  const startField = (value = "") =>
    '<label><span>In service since</span> <small>(optional)</small>' +
    '<input type="date" name="inServiceSince" min="1900-01-01" max="9999-12-31" value="' + esc(value) + '"></label>';
  function profileSummary(id) {
    const {date,permanent,ww} = profile(id);
    const showWW = permanent && ww;
    const text = (date
      ? '<span>In service since</span> <bdi>' + date.split("-").reverse().join("/") + '</bdi>'
      : '') + (date && showWW ? ' · ' : '') + (showWW ? '<bdi>' + esc(ww) + '</bdi>' : '');
    return text ? '<small class="fleetSince">' + text + '</small>' : "";
  }
  function profileControl(id) {
    if (!canEditProfile()) return "";
    return '<button type="button" class="editCarProfile" data-do="editProfile" data-id="' +
      esc(id) + '" aria-label="Edit ' + esc(name(id)) + '" title="Edit vehicle">' +
      '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M15 5l4 4M3 21l5-1L21 7a2.83 2.83 0 0 0-4-4L4 16z"/></svg></button>';
  }
  function editProfile(id) {
    if (!canEditProfile() || !activeCars().includes(id) || vehicleIssue) return;
    const previous = profile(id);
    const pendingPlate = additions.has(id) && !previous.permanent;
    window.loadSectionData("bookingHistory");
    detail(name(id), '<form id="vehicleProfile">' +
      (pendingPlate ? permanentField() : "") + startField(previous.date) +
      '<p class="quiet">Only affects rental days, occupancy and unused days in Compare. Leave blank to use the full period.</p>' +
      wwField(previous.ww,"unlinkedWW") + '<datalist id="unlinkedWW"></datalist>' +
      '<p class="quiet">Links old bookings to this car without changing the original records.</p>' +
      '<output aria-live="polite"></output>' +
      '<p role="alert" class="unpaid"></p><div>' +
      (previous.date ? '<button type="button" class="irisBtn">Clear date</button>' : "") +
      '<button type="submit" class="irisBtn primary">Save</button></div></form>');
    const form = $("vehicleProfile");
    const input = form.elements.inServiceSince;
    const ww = form.elements.ww;
    const preview = form.querySelector("output");
    function updateMatches() {
      if (!form.isConnected || !window.requireHistory("bookingHistory")) return;
      const counts = new Map();
      for (const b of source()) {
        const codes = wwNumbers(b.carName);
        if (codes.length !== 1 || numbers(b.carName).length || cars.includes(b.vehicle)) continue;
        counts.set(codes[0], (counts.get(codes[0]) || 0) + 1);
      }
      const taken = new Set(temporary.values());
      $("unlinkedWW").replaceChildren(...[...counts].filter(([code]) => !taken.has(code))
        .map(([code,n]) => new Option(n === 1 ? "1 booking" : n+" bookings",code)));
      previewWW();
    }
    function previewWW() {
      preview.textContent = "";
      let value;
      try { value = normalizeWW(ww.value); } catch { return; }
      if (!value || !window.requireHistory("bookingHistory")) return;
      const count = source().filter(b => {
        const ids = wwNumbers(b.carName);
        return ids.length === 1 && ids[0] === value && !numbers(b.carName).length &&
          (!cars.includes(b.vehicle) || b.vehicle === id);
      }).length;
      preview.textContent = count === 1 ? "1 matching booking" : count + " matching bookings";
    }
    ww.oninput = previewWW;
    form.updateMatches = updateMatches;
    updateMatches();
    const save = form.querySelector('[type="submit"]');
    if (previous.date) form.querySelector('[type="button"]').onclick = () => {input.value = ""};
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (save.disabled || !canEditProfile()) return;
      const date = input.value;
      save.disabled = true;
      try {
        const number = normalizeWW(ww.value);
        const permanent = pendingPlate ? normalizePlate(form.elements.plate.value) : previous.permanent;
        if (pendingPlate) {
          if (!number) throw Error("Keep the WW number to link this car’s earlier bookings.");
          if (permanent && (!validPlate(permanent) || /^\d{6}$/.test(permanent)))
            throw Error("Check the permanent plate, for example 12345-T-1.");
        }
        await runTransaction(db, async tx => {
          if (vehicleIssue || !activeCars().includes(id))
            throw Error("Vehicle changed. Reopen My vehicles.");
          if (pendingPlate) {
            const ref = doc(vehicles,id);
            const saved = (await tx.get(ref)).data();
            if (!saved || saved.removed || saved.plate !== additions.get(id)?.plate || permanentPlate(id))
              throw Error("Vehicle changed. Reopen My vehicles.");
            if (permanent && findPermanent(permanent,id))
              throw Error("This plate is already in My vehicles.");
            if (saved.plate !== permanent) tx.update(ref,{plate:permanent});
          }
          saveProfile(tx,vehicles,id,previous,date,number);
        });
        if (form.isConnected) $("irisDialog").close();
      } catch (error) {
        form.querySelector('[role="alert"]').textContent = error.message;
      } finally {
        save.disabled = false;
      }
    };
  }
  function garage() {
    return (
      '<form id="newVehicle" class="irisPanel"><h3>Add a car</h3>' +
      '<label>Car name<input required maxlength="45" placeholder="e.g. clio" autocapitalize="off" name="label"></label>' +
      '<p class="quiet">Enter a WW number, a permanent plate, or both.</p>' +
      wwField() + permanentField() + (canEditProfile() ? startField() : "") +
      '<button class="irisBtn primary" type="submit">＋ Add car</button><p role="status" id="vehicleStatus"></p></form>' +
      '<section class="irisPanel carList"><h3>Your cars</h3><div id="garageList"></div></section>'
    );
  }
  function showCars() {
    const list = $("garageList");
    if (!list) return;
    if (!loaded.has("vehicles")) {
      list.innerHTML = waiting();
      return;
    }
    const rows = activeCars().map(
      (id) =>
        '<div><i class="fas fa-car"></i>' +
        '<div class="vehicleIdentity">' + vehicleLabel(id) + profileSummary(id) + '</div>' +
        profileControl(id) +
        '<button type="button" class="removeCar" data-do="deleteVehicle" data-id="' +
        esc(id) +
        '" aria-label="Delete ' +
        esc(name(id)) +
        '" title="Delete car"><i class="far fa-trash-alt"></i></button></div>',
    );
    list.innerHTML =
      (vehicleIssue ? waiting() : "") +
      (rows.join("") || '<p class="quiet">No cars added yet.</p>');
  }
  const removalRef = (id) => doc(vehicles, "removed-" + id);
  function checkFleet() {
    if (!synced() || vehicleIssue || !loaded.has("expenses") || !window.historyReady())
      throw Error(
        vehicleIssue || "Wait for your cars and bookings to finish loading.",
      );
  }
  function removalCheck(id) {
    checkFleet();
    if (!activeCars().includes(id))
      throw Error("This car is no longer listed.");
    if (!plate(id))
      throw Error("This car needs a verified plate before it can be deleted.");
    const rentals = source().filter((b) => identify(b) === id);
    const work = tasks().filter((t) => linked(t, t.description) === id);
    if (rentals.some((b) => !returned(b)))
      throw Error(
        "This car has an active or upcoming booking. Return or reassign it before deleting the car.",
      );
    if (work.some((t) => t.status !== "done"))
      throw Error(
        "This car has an unfinished task. Complete or reassign the task before deleting the car.",
      );
    return (
      rentals.length > 0 ||
      work.length > 0 ||
      state().expenses.some((e) => linked(e, e.title) === id)
    );
  }
  async function deleteVehicle(id) {
    await window.loadRemovalRecords();
    removalCheck(id);
    const title = name(id);
    if (
      !confirm(
        "Delete " +
          title +
          " from My vehicles?\nBookings, expenses and task history will stay intact.",
      )
    )
      return;
    const builtIn = originalIds.includes(id);
    const ref = builtIn ? removalRef(id) : doc(vehicles, id);
    await runTransaction(db, async (tx) => {
      const saved = await tx.get(ref);
      const hasHistory = removalCheck(id);
      if (name(id) !== title)
        throw Error("This car changed. Check the plate and try again.");
      if (!hasHistory && (starts.has(id) || temporary.has(id)))
        saveProfile(tx,vehicles,id,profile(id),"","");
      // The original roster is one verified list. Exclude just the selected
      // ID, leaving all the other plate mappings and old records untouched.
      if (builtIn) {
        if (!saved.exists()) tx.set(ref, { removed: true });
        return;
      }
      const data = saved.data();
      if (
        !data ||
        data.removed ||
        data.label !== carLabel(id) ||
        data.plate !== additions.get(id)?.plate
      )
        throw Error("This car changed. Refresh and try again.");
      // A mistaken, unused addition can be deleted outright. Keep only the
      // vehicle identity if archived records still refer to this ID.
      if (hasHistory) tx.set(ref, { removed: true }, { merge: true });
      else tx.delete(ref);
    });
    if (current === "garage" && $("vehicleStatus")) {
      $("vehicleStatus").textContent = title + " removed.";
      $("vehicleStatus").className = "paid";
    }
  }
  function newDetails(tx,id,since,ww) {
    if (!since && !ww) return;
    const old = profile(id);
    saveProfile(tx,vehicles,id,old,since || old.date,ww || old.ww);
  }
  async function insertVehicle(id, record, initial = false, since = "", ww = "") {
    const ref = doc(vehicles, id);
    await runTransaction(db, async (tx) => {
      const existing = await tx.get(ref);
      if (existing.exists()) {
        if (initial) return;
        const saved = existing.data();
        if (!saved.removed)
          throw Error("This plate is already in My vehicles.");
        if (saved.plate !== record.plate && !(record.plate === "" && /^\d{6}$/.test(saved.plate)))
          throw Error(
            "This plate number already belongs to a different car in your history.",
          );
      }
      tx.set(ref, record);
      newDetails(tx,id,since,ww);
    });
  }
  root.addEventListener("submit", async (e) => {
    if (e.target.id !== "newVehicle") return;
    e.preventDefault();
    const form = e.target,
      btn = form.querySelector("button"),
      status = $("vehicleStatus");
    if (btn.disabled) return;
    const data = new FormData(form),
      since = data.get("inServiceSince") || "",
      label = data.get("label").trim();
    btn.disabled = true;
    try {
      if (!loaded.has("vehicles") || vehicleIssue)
        throw Error(vehicleIssue || "Wait for your cars to finish loading.");
      let ww = normalizeWW(data.get("ww"));
      let p = normalizePlate(data.get("plate"));
      if (/^\d{6}(?:-?W-?W\.?)?$/.test(p)) {
        const number = normalizeWW(p);
        if (ww && ww !== number) throw Error("Enter only one WW number.");
        ww = number;
        p = "";
      }
      if (!label) throw Error("Enter the car name.");
      if (!ww && !p) throw Error("Enter a WW number or a permanent plate.");
      if (p && !validPlate(p)) throw Error("Check the permanent plate, for example 12345-T-1.");
      const previous = p ? findPermanent(p) : cars.find(car => temporary.get(car) === ww);
      if (previous && !removed.has(previous))
        throw Error("This car is already in My vehicles. Use the pencil to edit it.");
      if (!p && previous && permanentPlate(previous))
        throw Error("Use the permanent plate to restore this car.");
      // A WW car keeps its ID for life, including after registration.
      const id = previous || (p ? customId(p) : "car-ww-" + crypto.randomUUID());
      if (previous && originalIds.includes(previous)) {
        if (plate(previous) !== p)
          throw Error("Use the original plate for this car.");
        await runTransaction(db, async (tx) => {
          const ref = removalRef(previous);
          if (!(await tx.get(ref)).exists())
            throw Error("This car is already in My vehicles.");
          tx.delete(ref);
          newDetails(tx,previous,since,ww);
        });
      } else await insertVehicle(id, { label, plate: p }, false, since, ww);
      form.reset();
      status.textContent =
        (previous && originalIds.includes(previous)
          ? name(previous)
          : label + " " + (p || ww)) + " added.";
      status.className = "paid";
    } catch (error) {
      status.textContent = error.message;
      status.className = "unpaid";
    } finally {
      btn.disabled = false;
    }
  });
  const validPlate = (p) =>
    /^[0-9]{1,6}(?:-[A-Z\u0621-\u064A]{1,3}-[0-9]{1,3})?$/.test(p);
  const customId = (p) => "car-" + serial(p);
  const findPermanent = (p,except) => cars.find(car =>
    car !== except && permanentPlate(car) && serial(permanentPlate(car)) === serial(p));

  const pack = (x) =>
    JSON.stringify(x, function (k, v) {
      return this[k] instanceof Timestamp
        ? { irisTime: [this[k].seconds, this[k].nanoseconds] }
        : v;
    });
  const canon = (x) =>
    JSON.stringify(JSON.parse(pack(x)), (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
          )
        : v,
    );

  // Keep the stale-edit check without creating any history documents.
  async function change(ref, patch) {
    await runTransaction(db, async (tx) => {
      const old = (await tx.get(ref)).data();
      if (!old) throw Error("Record no longer exists.");
      if (
        old &&
        ref.parent.id === "admin_bookings" &&
        patch.start &&
        editingVersion !== canon(old)
      )
        throw Error("This booking changed. Reopen it before saving.");
      if (ref.parent.id === "admin_bookings") {
        const after = {...old, ...patch};
        if (patch.restPaid && patch.restPaidAt) after.restPaidAt = new Date();
        await recordMoney(tx,ref,old,after);
      }
      tx.set(ref, patch, { merge: true });
    });
  }
  function updateLists() {
    cars = [...originalIds, ...additions.keys()];
    if (planCar && !activeCars().includes(planCar)) planCar = "";
    selectors();
    refresh();
    refreshVehicleLists();
    if (!$("view-finance").classList.contains("hidden"))
      renderFinanceDashboard();
    draw();
  }
  async function registerFleet() {
    if (!ready || !vehicles || !window.initialFleet) return;
    const session = generation;
    const seed = window.initialFleet;
    delete window.initialFleet;
    let codes;
    try {
      codes = atob(seed).split(",");
    } catch {
      return;
    }
    if (!(await validOriginal(codes)) || session !== generation) return;
    plates = codes.map((code) => code + "-T-1");
    updateLists();
    try {
      await insertVehicle("original", { codes }, true);
    } catch (e) {
      alert("The original car list could not sync. " + e.message);
    }
  }
  async function listen(uid, session) {
    // Vehicle registrations have their own user-scoped collection. Nothing
    // in the public vehicle catalogue or existing bookings is migrated.
    vehicles = collection(db, "admin_settings", uid, "vehicles");
    if(!window.irisAllowed&&!window.irisOffline)await registerFleet();
    if (session !== generation) return;
    let revision = 0;
    unsubscribe = onSnapshot(
      vehicles,
      async (snap) => {
        const current = ++revision;
        const dates = serviceDates(snap.docs);
        const aliases = firstPlates(snap.docs);
        const extra = new Map(),
          excluded = new Set();
        for (const entry of snap.docs) {
          const { label, plate: p, codes, removed: isRemoved } = entry.data();
          if (
            isRemoved &&
            entry.id.startsWith("removed-") &&
            originalIds.includes(entry.id.slice(8))
          ) {
            excluded.add(entry.id.slice(8));
            continue;
          }
          if (entry.id === "original" && (await validOriginal(codes)))
            plates = codes.map((c) => c + "-T-1");
          else if (
            typeof label === "string" &&
            typeof p === "string" &&
            ((validPlate(p) && (entry.id === customId(p) || wwVehicle(entry.id) || /^car-\d{6}$/.test(entry.id))) ||
             (!p && aliases.has(entry.id) && (wwVehicle(entry.id) || /^car-\d{6}$/.test(entry.id))))
          ) {
            extra.set(entry.id, { label, plate: p });
            if (isRemoved) excluded.add(entry.id);
          }
        }
        if (session !== generation || revision !== current) return;
        for (const p of plates) extra.delete(customId(p));
        starts = dates;
        temporary = aliases;
        additions = extra;
        removed = excluded;
        vehicleIssue = "";
        loaded.add("vehicles");
        updateLists();
      },
      () => {
        vehicleIssue =
          "Vehicle sync is unavailable. Refresh before adding another car.";
        // Preserve access to reservations and historical comparisons even
        // when this account cannot listen to the new collection.
        loaded.add("vehicles");
        updateLists();
      },
    );
  }
  function draw() {
    if (!ready) return;
    dashboard();
    if (root.classList.contains("hidden") || !labels[current]) return;
    if (current === "plan" && checkDates && $("availabilityResults")) {
      $("availabilityResults").innerHTML = availability();
      return;
    }
    if (current === "garage" && $("newVehicle")) {
      showCars();
      return;
    }
    const parts = {
      plan: planning,
      garage,
      compare,
      alerts,
    };
    const heading="<h2>"+labels[current]+"</h2>";
    const content=parts[current]();
    root.innerHTML=(current==="compare" && content.includes('id="metric"')
      ? '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:16px"><h2 style="margin:0;font-size:clamp(17px,5vw,24px)">'+labels[current]+'</h2>'+reportsMenu()+'</div>'
      : heading)+content;
    if (current === "garage") showCars();
    if ($("planCar")) $("planCar").value = planCar;
  }
  function detail(title, content) {
    $("irisDialog").innerHTML =
      buttons("close", "Close") + panel(esc(title), content);
    $("irisDialog").showModal();
  }
  const actions = {
    phoneSettings: () => $("phoneDialog").showModal(),
    go,
    open,
    day: (id) => {
      dayOffset = Number(id);
      dashboard();
    },
    returned: async (id) => {
      if (await markReturned(id)) closeBookingModal();
    },
    new: () => start(),
    breakdown,
    vehicleReport: async mode => {
      $("vehicleMenu")?.removeAttribute("open");
      if (current !== "compare" || (window.irisAllowed && !window.irisAllowed("compare"))) return;
      const module = await import("./vehicle-reports.mjs?v=3").catch(()=>null);
      if (!module) return alert(({fr:"Ouvrez ce rapport une fois en ligne.",ar:"افتح التقرير مرة واحدة مع الاتصال بالإنترنت."})[document.documentElement.lang] || "Open this report once while connected.");
      const {showReport} = module;
      if (current !== "compare" || $("irisDialog").open) return;
      const groups = bookingGroups();
      const fleet = [...groups.values()].filter(c=>groups.size===cars.length||plate(c.id)||c.rentals.length).map(({id,rentals,intervals}) => ({
        name:reportName(id), model:carLabel(id), since:starts.get(id), retired:removed.has(id), historical:id.startsWith('history-'),
        intervals, trips:rentals.map(b=>({date:b.start.slice(0,10), revenue:total(b),
          cash:b.restPaid?total(b):Number(b.amountReceived||0), due:due(b), days:days(b)}))
      }));
      showReport({mode:+mode,fleet,period,today:today(),money,esc,detail,usage});
    },
    editProfile,
    deleteVehicle,
    allTime: () => {
      period = "all";
      draw();
    },
    planMode: (mode) => {
      if (mode === "dates" && !checkDates) {
        if (!pickup || pickup.slice(0, 10) !== anchor)
          [pickup, dropoff] = dayDefaults();
        checkDates = true;
      } else if (mode === "day" && checkDates) {
        if (Number.isFinite(ms(pickup))) anchor = pickup.slice(0, 10);
        checkDates = false;
      }
      draw();
    },
    planBooking: () => start(planCar, ...dayDefaults()),
    bookFree: (id) => {
      const [from, until] = planningInterval();
      if (
        !synced() ||
        vehicleIssue ||
        !activeCars().includes(id) ||
        busyPeriod(from, until).busy.has(id)
      ) {
        draw();
        return alert("This car is no longer available for these dates.");
      }
      if (checkDates) return start(id, from, until);
      const [a, b] = dayDefaults();
      start(id, a, busyPeriod(a, b).busy.has(id) ? until : b);
    },
    task: (id) => {
      if (window.irisAllowed && !window.irisAllowed("service")) return;
      go("service");
      if (window.irisTaskCan && !window.irisTaskCan("edit")) return;
      editService(id);
      $("serviceForm").scrollIntoView();
    },

    unmatched: () =>
      detail(
        "Select Edit to assign a car",
        (current === "compare"
          ? source().filter(
              (b) =>
                !reportId(b) &&
                (period === "all" || b.start.startsWith(period)),
            )
          : current === "plan"
            ? busyPeriod(...planningInterval()).unmatched
            : unresolved()
        )
          .map((b) =>
            buttons(
              "edit",
              "Edit • " +
                esc(bookingName(b) + " " + b.clientName + " " + fmt(b.start)),
              b.id,
              "line",
            ),
          )
          .join(""),
      ),
    edit: (id) => {
      if (
        $("bookingEditor").classList.contains("hasDraft") &&
        !confirm("Discard the unfinished booking form?")
      )
        return;
      editMemo(id);
    },
    cancel: (id) => deleteMemo(id),
    close: () => {},
    pickDate: (date) => {
      anchor = date;
      draw();
    },
    move: (n) => {
      anchor = +n ? shift(anchor, +n) : today();
      draw();
    },
    pay: async (id) => {
      if (await toggleRestPaid(id, true)) closeBookingModal();
    },
    unpay: async (id) => {
      if (await toggleRestPaid(id, false)) closeBookingModal();
    },
  };
  document.addEventListener(
    "click",
    safe(async (e) => {
      const btn = e.target.closest("[data-do]");
      if (!btn) return;
      if ($("irisDialog").open) $("irisDialog").close();
      await actions[btn.dataset.do]?.(btn.dataset.id);
    }),
  );
  document.addEventListener(
    "change",
    safe(async (e) => {
      const { id, value } = e.target;
      if (id === "planCar") planCar = value;
      else if (!value) return;
      else if (id === "range")
        period = value === "all" ? "all" : today().slice(0, 7);
      else if (id === "anchor") anchor = value;
      else if (id === "period") period = value;
      else if (id === "metric") metric = value;
      else return;
      draw();
    }),
  );
  async function update(section) {
    if (section === "bookings" && $("irisDialog").open) $("vehicleProfile")?.updateMatches?.();
    if (section === "bookings" && !plates.length) {
      await recognizeRoster(source());
      if (plates.length) updateLists();
    }
    if (section) loaded.add(section);
    if (key)
      for (const b of source())
        if (b.privateBox && !privateInfo[b.privateBox]) {
          try {
            privateInfo[b.privateBox] = await unseal(b.privateBox);
          } catch {
            /* keep locked data intact */
          }
        }
    draw();
  }
  let lastClockCheck = Date.now(),
    lastDay = today();
  function refreshTime() {
    const check = Date.now();
    const crossed = (s) => ms(s) > lastClockCheck && ms(s) <= check;
    // Only rebuild the lists on an actual boundary. Keep search results,
    // the selected day and any unfinished form intact between updates.
    const transition =
      check < lastClockCheck ||
      source().some((b) => !b.returned && (crossed(b.start) || crossed(b.end)));
    lastClockCheck = check;
    if (transition || lastDay !== today()) {
      lastDay = today();
      refresh();
      refreshClock();
      draw();
    }
  }
  function tick() {
    if (!ready || document.hidden) return;
    refreshTime();
    if (current === "compare" || current === "plan") dashboard();
    else draw();
  }
  setInterval(tick, 15000);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("pageshow", tick);
  return {
    lock() {
      ready = false;
      generation++;
      unsubscribe?.();
      key = null;
      plates = [];
      starts.clear();
      temporary.clear();
      additions.clear();
      removed.clear();
      cars = [...originalIds];
      privateInfo = {};
      loaded.clear();
    },
    async init(uid) {
      const session = ++generation;
      // Preserve already unlocked private notes on trusted devices.
      // They are independent of fleet registration and normal booking edits.
      try {
        const saved = !window.irisOffline && !window.irisAllowed && localStorage["irisSetup-" + uid];
        if (saved) await unlock(saved);
      } catch {}
      if (session !== generation) return;
      $("phoneSetup").querySelector("summary").onclick = () => {
        $("setupImport").hidden = !!key || $("phoneSetup").open;
      };
      $("setupFile").onchange = async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        const result = $("setupResult");
        try {
          if (file.size > 65536) throw Error();
          const raw = (await file.text()).trim();
          if (session !== generation || key) return;
          if ((await hash(raw)) !== setupDigest || session !== generation) throw Error();
          localStorage.setItem("irisSetup-" + uid, raw);
          result.textContent = "Setup saved locally. Reload to unlock.";
        } catch {
          result.textContent = "Could not import. Check your original setup file and device storage.";
        } finally {
          event.target.value = "";
        }
      };
      ready = true;
      for (const id of ["irisPhone", "irisNotes"]) {
        $(id).closest("label").hidden = !key;
        $(id).disabled = !key;
      }
      selectors();
      await listen(uid, session);
      await update();
    },
    returned,
    registerFleet,
    rentalLabel,
    refreshTime,
    update,
    matchesBooking,
    bookingLabel: rentalLabel,
    bookingName,
    vehicleName: name,
    vehicleParts,
    remindersDue,
    selectVehicle,
    money,
    due,
    esc,
    vehicleCaption(record) {
      const id = linked(record, record.title || record.description);
      return id
        ? '<small class="vehicleCaption">' + esc(name(id)) + "</small>"
        : "";
    },
    change,
    identify,
    plate,
    leave() {
      current = "";
      $("irisDialog").close();
    },
    filter(b) {
      return (
        (!val("irisFilter") || identify(b) === val("irisFilter")) &&
        (!val("irisDate") ||
          (b.start.slice(0, 10) <= val("irisDate") &&
            b.end.slice(0, 10) >= val("irisDate"))) &&
        (!val("irisPaid") || (val("irisPaid") === "due") === due(b) > 0)
      );
    },
    edit(b) {
      closeBookingModal();
      go("bookings");
      $("bookingEditor").classList.add("hasDraft");
      lastEdit = b.id;
      const { id, ...original } = b;
      editingVersion = canon(original);
      selectVehicle("irisCar", identify(b), true);
      $("unassignedName").textContent = identify(b)
        ? ""
        : "Original entry · " + bookingName(b);
      $("irisPhone").value = info(b).phone || "";
      $("irisNotes").value = info(b).notes || "";
      $("irisRefund").checked = !!b.refunded;
      quote();
      $("bookingEditor").open = true;
      $("bookingTitle").textContent = lastEdit ? "Edit booking" : "New booking";
      root.parentElement.scrollTop = 0;
    },
    modal(b) {
      const next =
        !returned(b) &&
        identify(b) &&
        source()
          .filter(
            (c) =>
              !returned(c) &&
              identify(c) === identify(b) &&
              c.start >= b.end &&
              c.start >= now(),
          )
          .sort((a, b) => a.start.localeCompare(b.start))[0];
      $("modalCarName").innerHTML = rentalLabel(b);
      $("bookingModal").querySelector(".custom-scroll").scrollTop = 0;
      $("irisDetail").innerHTML =
        esc(
          [
            next ? "Next pickup " + fmt(next.start) : "",
            info(b).phone,
            info(b).notes,
            b.refunded ? "Deposit refunded" : "",
          ]
            .filter(Boolean)
            .join(" • "),
        ) +
        '<div class="bookingActions">' +
        buttons("edit", "Edit / extend", b.id) +
        (due(b)
          ? buttons("pay", "Mark paid", b.id, "primary")
          : b.restPaid
            ? buttons("unpay", "Mark unpaid", b.id)
            : "") +
        (!returned(b) && b.start <= now()
          ? buttons("returned", "Mark returned", b.id)
          : "") +
        buttons("cancel", "Delete", b.id, "danger") +
        "</div>";
    },
    async prepare(data, editId) {
      if (!synced()) throw Error("Wait for the Dell to finish syncing before saving.");
      if (data.end <= data.start) throw Error("Return must follow pickup.");
      const id = val("irisCar"),
        old = source().find((b) => b.id === editId);
      if (!id && (!old || identify(old))) throw Error("Choose a vehicle.");
      if (
        removed.has(id) &&
        (!old || id !== identify(old) || (!old.returned && !returned(data)))
      )
        throw Error("Choose a car currently in My vehicles.");
      if (
        id &&
        !old?.returned &&
        !returned(data) &&
        conflicts(id, data.start, data.end, editId) &&
        !confirm(
          "Vehicle already reserved or in maintenance. Save overlapping booking anyway?",
        )
      )
        return false;
      if (
        !old?.returned &&
        !returned(data) &&
        unresolved().some(
          (b) =>
            b.id !== editId && overlaps(data.start, data.end, b.start, b.end),
        ) &&
        !confirm("An unmatched booking overlaps. Continue?")
      )
        return false;
      if (+data.price < 0) throw Error("Check daily price and extras.");
      if (
        old?.privateBox &&
        !privateInfo[old.privateBox] &&
        (val("irisPhone") || val("irisNotes"))
      )
        throw Error("Unlock private fields before editing these details.");
      // Keep an existing name intact unless the owner switches vehicles.
      data.carName =
        old && id === identify(old) ? old.carName || name(id) : name(id);
      data.vehicle = id;
      data.refunded = $("irisRefund").checked;
      if (
        val("irisPhone") ||
        val("irisNotes") ||
        (old?.privateBox && privateInfo[old.privateBox])
      )
        data.privateBox = await seal({
          phone: val("irisPhone"),
          notes: val("irisNotes"),
        });
      if (
        old?.restPaid &&
        total(data) !== total(old) &&
        !confirm(
          "Total changed. Keep the existing paid-in-full status? Cancel to review payment first.",
        )
      )
        return false;
      return true;
    },
    now,
    local,
  };
}

export function styleReport(sheet, items) {
  sheet.views = [{ state: "frozen", ySplit: 7, showGridLines: false }];
  sheet.pageSetup = {
    orientation: "landscape",
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: "7:7",
  };
  sheet.headerFooter.oddFooter = "&LBlack Iris Cars&R&P / &N";
  sheet.autoFilter = "A7:N" + Math.max(7, sheet.rowCount);
  [17, 18, 26, 27, 18, 14, 17, 17, 15, 17, 19, 30, 16, 20].forEach(
    (w, i) => (sheet.getColumn(i + 1).width = w),
  );
  const years = [...new Set(items.map((x) => x.start.slice(0, 4)))].sort();
  const range = [$("finStartDate").value, $("finEndDate").value]
    .filter(Boolean)
    .join(" – ");
  sheet.getCell("A6").value =
    "BLACK IRIS CARS     /     " +
    range +
    "     •     " +
    sheet.getCell("A6").value +
    (years.length > 1 ? "     •     Months combined across years" : "");
  sheet.eachRow((row, r) => {
    row.height = r === 6 ? 38 : r > 7 ? 34 : 25;
    row.eachCell({ includeEmpty: true }, (cell, c) => {
      if (r === 6 && c !== 1) return;
      const title = [1, 5, 6, 7].includes(r);
      const num =
        r > 7 ? [10, 11, 13].includes(c) : r >= 2 && r <= 5 && c % 3 !== 1;
      if (r >= 2 && r <= 4 && c % 3 === 1)
        cell.value = String(cell.value).replace(/-26$/, "");
      if (
        num &&
        cell.value !== "" &&
        cell.value != null &&
        Number.isFinite(Number(cell.value))
      ) {
        cell.value = Number(cell.value);
        cell.numFmt = '#,##0.00;[Red](#,##0.00);"-"';
      }
      const warn =
        r > 7 &&
        c === 12 &&
        cell.value &&
        !items[r - 8]?.isRestPaid &&
        items[r - 8]?.displayRest > 0;
      const bg = title
        ? r === 6
          ? "0F766E"
          : r === 5
            ? "4338CA"
            : "202B58"
        : warn
          ? "FEF3C7"
          : r < 5
            ? ["EEF2FF", "ECFDF5", "EFF6FF", "F5F3FF"][Math.floor((c - 1) / 3)]
            : r % 2
              ? "F1F5F9"
              : "FFFFFF";
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF" + bg },
      };
      cell.font = {
        name: "Calibri",
        size: r === 6 ? 15 : 11,
        bold: title || warn || c === 11,
        color: { argb: title ? "FFFFFFFF" : warn ? "FF92400E" : "FF1E293B" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: num
          ? "right"
          : r > 7 && [3, 4, 12].includes(c)
            ? "left"
            : "center",
        wrapText: true,
      };
      cell.border = { bottom: { style: "thin", color: { argb: "FFE2E8F0" } } };
    });
  });
}
