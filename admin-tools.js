import {
  doc,
  collection,
  onSnapshot,
  runTransaction,
  Timestamp,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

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
const cars = models.map((_, i) => "iris" + i);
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
async function unlock(text) {
  if (
    (await hash(text.trim())) !==
    "07b1cae81115b23ccce693c266ad50fdfeef4b72ca66986a4b9b9477b965e09a"
  )
    throw Error("Choose the original Iris-private.json.");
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
  if (!key) throw Error("Load Iris-private.json in My vehicles first.");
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
const model = (id) => models[cars.indexOf(id)] || "";
const plate = (id) => plates[cars.indexOf(id)] || "";

// Verify the entire roster before assigning model slots. Never guess a model
// from a partial set, or publish a list of individual plates.
const rosterFingerprint =
  "dee0efd6e43c31c66e279cf2d4deaa658ab265bd1b06b432e7c492d2769ef517";
const modelOrder = [9, 4, 2, 3, 6, 5, 7, 8, 0, 1, 10];
async function recognizeRoster(bookings) {
  if (plates.length) return;
  const frequency = new Map();
  for (const { carName } of bookings) {
    const codes = String(carName || "").match(/\d{5}/g) || [];
    for (const code of codes)
      frequency.set(code, (frequency.get(code) || 0) + 1);
  }
  const sorted = [...frequency.keys()].sort(
    (a, b) => frequency.get(b) - frequency.get(a),
  );
  if (sorted.length < cars.length) return;
  const main = sorted.slice(0, cars.length);
  const candidates = [main];
  // A typo or a former vehicle can displace a low-frequency plate.
  for (const spare of sorted.slice(cars.length, cars.length + 10)) {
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
const name = (id) => [plate(id), model(id)].filter(Boolean).join(" · ");
const vehicleLabel = (id, fallback = "") =>
  plate(id)
    ? '<span class="plateLabel"><b>' +
      esc(plate(id)) +
      "</b><small>" +
      esc(model(id)) +
      "</small></span>"
    : '<span class="plateLabel"><b>' +
      esc(fallback || model(id) || "Unassigned") +
      "</b></span>";
function identify(b) {
  const text = String(b.carName || "")
    .trim()
    .toLowerCase();
  const hits = cars.filter(
    (id) => plate(id) && text.includes(plate(id).slice(0, 5)),
  );
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) return "";
  if (cars.includes(b.vehicle)) return b.vehicle;
  return cars.find((id) => model(id).toLowerCase() === text) || "";
}
const linked = (record, text) =>
  identify({ vehicle: record.vehicle, carName: record.carName || text });
function matchesBooking(b, query) {
  const id = identify(b);
  const words = [
    b.clientName,
    b.contractNumber,
    b.carName,
    name(id),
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
const overlaps = (a, b, c, d) => a < d && b > c;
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
const options = (blank = "Choose vehicle") =>
  '<option value="">' +
  blank +
  "</option>" +
  cars
    .map((id) => '<option value="' + id + '">' + name(id) + "</option>")
    .join("");
const labels = {
  plan: "Planning",
  available: "Availability",
  garage: "My vehicles",
  compare: "Compare vehicles",
  alerts: "Notifications",
};
export function install(db, state, refresh) {
  const profiles = "iris_profiles";
  let dayOffset = 0,
    fleet = {},
    privateInfo = {},
    current = "",
    selected = "",
    period = "all",
    anchor = today(),
    singleDay = window.matchMedia("(max-width: 767px)").matches,
    from = now(),
    to = shift(today(), 1) + now().slice(10),
    metric = "Revenue",
    lastEdit = "",
    editingVersion = "",
    ready = false;
  const off = (id) => fleet[id]?.inactive;
  const info = (b) => privateInfo[b.privateBox] || {};
  const bookingLabel = (b) => vehicleLabel(identify(b), b.carName);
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
        title.replace(/<[^>]+>/g, " "),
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
  const grid = (body) => '<div class="irisGrid">' + body + "</div>";
  const empty = '<p class="quiet">Nothing scheduled</p>';

  const setup = () =>
    key
      ? ""
      : '<details class="setup"><summary>' +
        (plates.length ? "Unlock private fields" : "Connect your plates") +
        '</summary><p>Choose Iris-private.json on this device to load your plates and private fields.</p><input type="file" class="irisKey" accept=".json"></details>';
  const loaded = new Set();
  const synced = () => loaded.size === 3;
  const ops = $("irisOps"),
    root = $("view-tools");
  function selectors() {
    for (const id of ["irisCar", "irisFilter", "irisTask", "irisExpense"]) {
      const old = val(id);
      $(id).innerHTML = options(
        {
          irisFilter: "All vehicles",
          irisTask: "Personal reminder",
          irisExpense: "General expense",
        }[id],
      );
      $(id).value = old || "";
    }
  }
  selectors();
  $("irisCar").onchange = () => {
    $("memoCar").value = model(val("irisCar"));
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
    $("unassignedName").textContent = "";
    $("bookingTitle").textContent = "New booking";
    $("bookingEditor").classList.remove("hasDraft");
    $("bookingEditor").open = false;
    setTimeout(quote);
  });
  function go(page) {
    root.classList.remove("expanded");

    current = page;
    selected = "";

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
    $("memoCar").value = model(id);
    $("memoStart").value = a;
    $("memoEnd").value = b;
    quote();
    if (id || a || b) $("bookingEditor").classList.add("hasDraft");
    $("bookingEditor").open = true;
    $("bookingTitle").textContent = lastEdit ? "Edit booking" : "New booking";
    root.parentElement.scrollTop = 0;
  }
  function blocks(id, skip) {
    const list = source()
      .filter((b) => identify(b) === id && b.id !== skip && !b.returned)
      .map((b) => ({
        ...b,
        end: b.end < now() ? "9999-12-31T23:59" : b.end,
        original: b.end,
      }));
    for (const t of tasks())
      if (linked(t, t.description) === id && t.until && t.status !== "done")
        list.push({ start: t.dueDate, end: t.until, task: t });
    return list.sort((a, b) => a.start.localeCompare(b.start));
  }
  function conflicts(id, a, b, skip) {
    return blocks(id, skip).filter((x) => overlaps(a, b, x.start, x.end));
  }
  const unresolved = () => source().filter((b) => !b.returned && !identify(b));
  function warning() {
    if (!synced())
      return panel(
        "Waiting for Firestore",
        "Availability is unconfirmed until bookings, tasks and fleet have loaded.",
      );
    const unknown = unresolved();
    return unknown.length
      ? panel(
          "Check availability manually",
          unknown.length +
            " open bookings need a vehicle match. " +
            buttons("unmatched", "Match now"),
        )
      : "";
  }

  function row(b, detail = "") {
    return buttons(
      "open",
      bookingLabel(b) +
        '<span class="rowInfo">' +
        esc(b.clientName) +
        " · " +
        fmt(b.start) +
        " – " +
        fmt(b.end) +
        detail +
        "</span>",
      b.id,
      "line",
    );
  }
  function schedule(day) {
    const events = [];
    for (const b of source()) {
      if (b.returned) continue;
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
              bookingLabel(b) +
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
  function status(id) {
    if (off(id)) return "Inactive";
    const active = blocks(id).find((x) => x.start <= now() && x.end > now());
    return active ? (active.task ? "Maintenance" : "Rented") : "Available";
  }
  function alerts() {
    const list = tasks()
      .filter((t) => t.status !== "done")
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return (
      source()
        .filter((b) => !b.returned && b.end < now())
        .map((b) => row(b, " • Overdue"))
        .join("") +
        list
          .map((t) =>
            buttons(
              "task",
              esc(
                fmt(t.dueDate) +
                  " • " +
                  name(linked(t, t.description)) +
                  " " +
                  t.description,
              ),
              t.id,
              "line",
            ),
          )
          .join("") || empty
    );
  }

  function dashboard() {
    const date = shift(today(), dayOffset);
    const day = new Date(date + "T12:00").toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const overdue = source().filter((b) => !b.returned && b.end < now()).length;
    const upcoming = tasks().filter(
      (t) => t.status !== "done" && t.dueDate.slice(0, 10) <= shift(today(), 2),
    ).length;
    const badge = overdue + upcoming;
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
      buttons(
        "go",
        '<i class="far fa-calendar-check"></i> Availability',
        "available",
      ) +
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
              [
                overdue
                  ? overdue + " overdue return" + (overdue === 1 ? "" : "s")
                  : "",
                upcoming
                  ? upcoming +
                    " reminder" +
                    (upcoming === 1 ? "" : "s") +
                    " due"
                  : "",
              ]
                .filter(Boolean)
                .join(" · ") +
              ' <i class="fas fa-chevron-right"></i>',
            "alerts",
            "notice",
          )
        : "") +
      (synced() && !plates.length ? setup() : "");
  }
  // A single day fits a phone. Keep the time scale available in Week.
  function dailyPlan() {
    const end = shift(anchor, 1) + "T00:00";
    const begin = anchor + "T00:00";
    const time = (s) => s.slice(11, 16);
    return (
      '<div class="dayList">' +
      cars
        .map((id) => {
          const entries = source()
            .filter((b) => identify(b) === id)
            .map((b) => ({
              ...b,
              end: b.actualEnd && b.actualEnd < b.end ? b.actualEnd : b.end,
            }))
            .concat(blocks(id).filter((b) => b.task))
            .filter(
              (b) =>
                overlaps(begin, end, b.start, b.end) ||
                (!b.task && !b.returned && b.end < now() && anchor >= today()),
            )
            .sort((a, b) => a.start.localeCompare(b.start));
          const list = entries
            .map((b) => {
              const late = !b.task && !b.returned && b.end < now();
              const label =
                (b.start < begin ? "00:00" : time(b.start)) +
                " – " +
                (b.end >= end ? "24:00" : time(b.end));
              const caption = late ? "Overdue · " + fmt(b.end) : label;
              return buttons(
                b.task ? "task" : "open",
                "<strong>" +
                  caption +
                  "</strong>" +
                  esc(b.task?.description || b.clientName || "Booking"),
                b.task?.id || b.id,
                "slot " +
                  (late
                    ? "late"
                    : b.task
                      ? "service"
                      : b.returned
                        ? "past"
                        : ""),
              );
            })
            .join("");
          return (
            '<div class="dayRow">' +
            vehicleLabel(id) +
            "<div>" +
            (list ||
              (off(id)
                ? "Inactive"
                : !synced() || unresolved().length
                  ? "Check dates"
                  : buttons("addDay", "＋ Booking", id, "free"))) +
            "</div></div>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  function planning() {
    let out =
      '<div class="segment planSpan">' +
      buttons("span", "Day", "day", singleDay ? "chosen" : "") +
      buttons("span", "Week", "week", singleDay ? "" : "chosen") +
      "</div>" +
      '<div class="irisActions dateActions">' +
      buttons(
        "move",
        '<i class="fas fa-chevron-left" aria-label="Previous"></i>',
        singleDay ? "-1" : "-7",
      ) +
      '<input type="date" id="anchor" value="' +
      anchor +
      '">' +
      buttons(
        "move",
        '<i class="fas fa-chevron-right" aria-label="Next"></i>',
        singleDay ? "1" : "7",
      ) +
      buttons("move", "Today", "0") +
      (!singleDay || root.classList.contains("expanded")
        ? buttons(
            "full",
            root.classList.contains("expanded")
              ? "Exit full screen"
              : "Full screen",
          )
        : "") +
      "</div>" +
      warning();
    if (singleDay) return out + dailyPlan();
    const dates = Array.from({ length: 7 }, (_, i) => shift(anchor, i));
    const left = (s) => {
      const day = s.slice(0, 10);
      return (
        ((ms(day) - ms(anchor)) / DAY) * 192 +
        (+s.slice(11, 13) + s.slice(14, 16) / 60) * 8
      );
    };
    const track = (caption, body) =>
      '<div class="track"><b>' + caption + "</b><div>" + body + "</div></div>";
    out +=
      '<p class="quiet">Tap an empty hour to book. An amber line marks unpaid bookings.</p><div class="timeline">' +
      track(
        "Fleet",
        dates
          .map(
            (d) =>
              '<strong class="' +
              (d === today() ? "today" : "") +
              '">' +
              new Date(d + "T12:00").toLocaleDateString("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short",
              }) +
              '<small style="display:block;word-spacing:31px">00 06 12 18</small>' +
              "</strong>",
          )
          .join(""),
      );
    for (const id of cars) {
      let bars = source()
        .filter((b) => identify(b) === id)
        .map((b) => ({
          ...b,
          end: b.actualEnd && b.actualEnd < b.end ? b.actualEnd : b.end,
        }))
        .concat(blocks(id).filter((x) => x.task));
      let lanes = [];
      const html = bars
        .filter((b) => left(b.end) > 0 && left(b.start) < 1344)
        .sort((a, b) => a.start.localeCompare(b.start))
        .map((b) => {
          const l = Math.max(0, left(b.start)),
            w = Math.max(26, Math.min(1344, left(b.end)) - l);
          let lane = lanes.findIndex((x) => x <= l);
          if (lane < 0) lane = lanes.length;
          lanes[lane] = l + w;
          const text = b.task ? b.task.description : b.clientName;
          return (
            '<button data-do="' +
            (b.task ? "task" : "open") +
            '" data-id="' +
            esc(b.task?.id || b.id) +
            '" style="left:' +
            l +
            "px;width:" +
            w +
            "px;top:" +
            (4 + 52 * lane) +
            "px;background:" +
            (b.task
              ? "#b45309"
              : b.returned
                ? "#64748b"
                : b.end < now()
                  ? "#be123c"
                  : "#0d7169") +
            ";border-left:5px solid " +
            (due(b) ? "#fbbf24" : "transparent") +
            '">' +
            esc(text) +
            "<br>" +
            fmt(b.start) +
            " – " +
            fmt(b.end) +
            "</button>"
          );
        })
        .join("");
      out += track(
        vehicleLabel(id) + (off(id) ? " • Off" : ""),
        '<div data-track="' +
          id +
          '" style="height:' +
          Math.max(60, 8 + 52 * lanes.length) +
          'px">' +
          dates
            .map(
              (d) =>
                '<span class="' + (d === today() ? "today" : "") + '"></span>',
            )
            .join("") +
          html +
          "</div>",
      );
    }
    return out + "</div>";
  }
  function availability() {
    return (
      '<div class="irisActions"><label>Pickup<input type="datetime-local" id="from" value="' +
      from +
      '"></label><label>Return<input type="datetime-local" id="to" value="' +
      to +
      '"></label></div>' +
      warning() +
      (!(from && to > from)
        ? "Choose a later return."
        : cars
            .map((id) => {
              const hit = conflicts(id, from, to)[0];
              let next = ms(from);
              for (const b of blocks(id))
                if (ms(b.end) > next && ms(b.start) < next + ms(to) - ms(from))
                  next = ms(b.end);
              const msg = !synced()
                ? "Waiting for data"
                : off(id)
                  ? "Inactive"
                  : !hit
                    ? unresolved().length
                      ? "Check unmatched bookings"
                      : "Available"
                    : next >= ms("9999-01-01")
                      ? "Awaiting overdue return"
                      : (hit.task ? "Maintenance" : "Reserved") +
                        " • Next fit " +
                        fmt(local(new Date(next)));
              return buttons(
                synced() && !hit && !off(id) ? "reserve" : "noop",
                vehicleLabel(id) +
                  "<span class=availabilityState>" +
                  msg +
                  "</span>",
                id,
                "line " +
                  (synced() && !hit && !off(id) && !unresolved().length
                    ? "free"
                    : ""),
              );
            })
            .join(""))
    );
  }

  function stats(range = period) {
    const all = range === "all";
    const starts = source()
      .map((b) => b.start.slice(0, 10))
      .filter(Boolean)
      .sort();
    const first = starts[0] || today(),
      last =
        source()
          .map((b) => b.end.slice(0, 10))
          .sort()
          .pop() || today();
    const a = all ? first : range + "-01",
      z = all
        ? shift(last > today() ? last : today(), 1)
        : shift(a, new Date(+range.slice(0, 4), +range.slice(5), 0).getDate());
    return cars.map((id) => {
      const bookings = source().filter((b) => identify(b) === id);
      const rentals = bookings.filter((b) => all || b.start.startsWith(range));
      const expenses = state().expenses.filter(
        (e) => linked(e, e.title) === id,
      );
      const work = tasks().filter(
        (t) => linked(t, t.description) === id && t.status === "done",
      );
      const Revenue = sum(rentals, total);
      const Maintenance = sum(
        work.filter((t) => all || t.dueDate.startsWith(range)),
        (t) => t.cost,
      );
      const Expenses =
        Maintenance +
        sum(
          expenses.filter((e) => all || e.date.startsWith(range)),
          (e) => e.amount,
        );
      const used = new Set();
      for (const b of bookings) {
        const end = b.actualEnd || b.end;
        for (
          let d = b.start.slice(0, 10) > a ? b.start.slice(0, 10) : a;
          d < z && d + "T00:00" < end;
          d = shift(d, 1)
        )
          used.add(d);
      }
      const count = Math.max(1, (ms(z) - ms(a)) / DAY);
      const purchased = fleet[id]?.price;
      const net =
        sum(
          bookings.filter((b) => b.returned),
          total,
        ) -
        sum(expenses, (e) => e.amount) -
        sum(work, (t) => t.cost);
      return {
        id,
        Revenue,
        Profit: Revenue - Expenses,
        Expenses,
        Maintenance,
        Occupancy: Math.round((100 * used.size) / count),
        "Unused days": count - used.size,
        "Daily rate": Revenue / Math.max(1, sum(rentals, days)),
        Recovery: +purchased ? Math.round((net * 100) / purchased) : null,
      };
    });
  }
  function chart(list, k) {
    const max = Math.max(1, ...list.map((x) => Math.abs(x[k])));
    return list
      .sort((a, b) => (b[k] ?? -Infinity) - (a[k] ?? -Infinity))
      .map((x) => {
        const n = x[k],
          display =
            n == null
              ? "—"
              : ["Occupancy", "Recovery"].includes(k)
                ? n + "%"
                : k === "Unused days"
                  ? n
                  : money(n);
        return buttons(
          "profile",
          vehicleLabel(x.id) +
            "<strong>" +
            display +
            '</strong><span class="meter"><i style="width:' +
            (Math.abs(n) * 100) / max +
            "%;background:" +
            (n < 0 ? "#b44238" : "#117e75") +
            '"></i></span>',
          x.id,
          "bar",
        );
      })
      .join("");
  }
  function compare() {
    if (!synced()) return warning();
    if (!plates.length)
      return panel(
        "Link historical bookings",
        "Load the fleet file to match old plates before comparing cars." +
          setup(),
      );
    const list = stats();
    const missed = source().filter(
      (b) => !identify(b) && (period === "all" || b.start.startsWith(period)),
    ).length;
    return (
      '<div class="reportPick"><label>Period<select id="range"><option value="all">All time</option><option value="month" ' +
      (period === "all" ? "" : "selected") +
      '>Month</option></select></label><label>Compare<select id="metric">' +
      Object.keys(list[0])
        .slice(1)
        .map(
          (k) =>
            "<option " +
            (metric === k ? "selected" : "") +
            ">" +
            k +
            "</option>",
        )
        .join("") +
      "</select></label></div>" +
      (period === "all"
        ? ""
        : '<input aria-label="Month" type="month" id="period" value="' +
          period +
          '">') +
      (missed
        ? buttons(
            "unmatched",
            missed + " unmatched bookings · Review",
            "",
            "notice",
          )
        : "") +
      '<div class="irisPanel">' +
      chart(list, metric) +
      '</div><details class="setup"><summary>How these estimates work</summary>Booked value by pickup date, linked expenses and completed services by due date. Count each cost once. Occupancy uses days touched across the selected period. Recovery uses returned rentals and linked costs since the first booking. Finance Reports is unchanged.</details>' +
      panel(
        "Future booked value",
        money(
          sum(
            source().filter(
              (b) => identify(b) && !b.returned && b.start > now(),
            ),
            total,
          ),
        ),
      )
    );
  }
  function garage() {
    if (!selected)
      return (
        setup() +
        warning() +
        cars
          .map((id) =>
            buttons(
              "profile",
              vehicleLabel(id) +
                "<span class=availabilityState>" +
                (synced() &&
                (status(id) !== "Available" || !unresolved().length)
                  ? status(id)
                  : "Check dates") +
                "</span>",
              id,
              "line",
            ),
          )
          .join("")
      );
    const id = selected,
      p = fleet[id] || {},
      bs = source()
        .filter((b) => identify(b) === id)
        .sort((a, b) => b.start.localeCompare(a.start));
    const field = (k, title, type = "text") =>
      "<label>" +
      title +
      '<input id="p' +
      k +
      '" type="' +
      type +
      '" value="' +
      esc(p[k]) +
      '"></label>';
    const renderList = (rows) => rows.map((b) => row(b)).join("") || empty;
    return (
      buttons("go", "‹ All vehicles", "garage") +
      panel(
        vehicleLabel(id),
        setup() +
          (p.photo ? '<img alt="Vehicle" src="' + esc(p.photo) + '">' : "") +
          grid(
            field("fuel", "Fuel") +
              field("gear", "Transmission") +
              field("date", "Purchased", "date") +
              field("price", "Purchase price DH", "number"),
          ) +
          '<label>Photo<input id="pPhoto" type="file" accept="image/*"></label><label><input id="pOff" type="checkbox" ' +
          (p.inactive ? "checked" : "") +
          "> Temporarily inactive</label>" +
          buttons("saveProfile", "Save", id, "primary") +
          "<p>" +
          sum(bs, days) +
          " booked days • " +
          money(sum(bs, total)) +
          " booked • " +
          stats("all").find((r) => r.id === id).Occupancy +
          "% occupancy overall" +
          "</p>",
      ) +
      panel(
        "Current & upcoming",
        renderList(bs.filter((b) => !b.returned && b.end >= now())),
      ) +
      panel(
        "History",
        renderList(bs.filter((b) => b.returned || b.end < now())),
      ) +
      panel(
        "Maintenance",
        tasks()
          .filter((t) => linked(t, t.description) === id)
          .map((t) =>
            buttons(
              "task",
              esc(t.description) + " · " + fmt(t.dueDate) + " · " + t.status,
              t.id,
              "line",
            ),
          )
          .join("") || empty,
      )
    );
  }
  async function saveProfile(id) {
    requireKey();
    if (fleet[id]?.locked)
      throw Error("Cannot unlock this profile. No changes saved.");
    const data = { inactive: $("pOff").checked, photo: fleet[id]?.photo || "" };
    for (const k of ["fuel", "gear", "price", "date"]) data[k] = val("p" + k);
    const file = $("pPhoto").files[0];
    if (file) {
      const image = await createImageBitmap(file),
        canvas = document.createElement("canvas"),
        scale = Math.min(1, 460 / Math.max(image.width, image.height));
      canvas.width = image.width * scale;
      canvas.height = image.height * scale;
      canvas
        .getContext("2d")
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      data.photo = canvas.toDataURL("image/jpeg", 0.65);
    }
    await change(
      doc(db, profiles, id),
      { box: await seal(data), inactive: data.inactive },
      true,
    );
    alert("Profile saved");
  }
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
  async function change(ref, patch, create = false) {
    await runTransaction(db, async (tx) => {
      const old = (await tx.get(ref)).data();
      if (!old && !create) throw Error("Record no longer exists.");
      if (
        old &&
        ref.parent.id === "admin_bookings" &&
        patch.start &&
        editingVersion !== canon(old)
      )
        throw Error("This booking changed. Reopen it before saving.");
      tx.set(ref, patch, { merge: true });
    });
  }
  let unsub,
    seq = 0,
    device = "";
  function listen() {
    unsub?.();
    unsub = onSnapshot(
      collection(db, profiles),
      async (snap) => {
        const version = ++seq,
          updated = {};
        for (const d of snap.docs) {
          try {
            updated[d.id] = key
              ? await unseal(d.data().box)
              : { inactive: d.data().inactive };
          } catch {
            updated[d.id] = { inactive: d.data().inactive, locked: true };
          }
        }
        if (version === seq) {
          fleet = updated;
          loaded.add("profiles");
          draw();
        }
      },
      alertError,
    );
  }
  function draw(force = false) {
    if (!ready) return;
    if (!ops.querySelector("details[open]") || plates.length) dashboard();
    if (root.classList.contains("hidden") || !labels[current]) return;

    if (!force && current === "garage" && selected && root.querySelector("h2"))
      return;
    const parts = {
      plan: planning,
      available: availability,
      garage,
      compare,

      alerts: () =>
        buttons("go", "＋ Task or reminder", "service") +
        panel("Overdue & reminders", alerts()),
    };
    root.innerHTML = "<h2>" + labels[current] + "</h2>" + parts[current]();
  }
  function detail(title, content) {
    $("irisDialog").innerHTML =
      buttons("close", "Close") + panel(esc(title), content);
    $("irisDialog").showModal();
  }
  const actions = {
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
    reserve: (id) => start(id, from, to),
    profile: (id) => {
      go("garage");
      selected = id;
      draw(true);
    },
    saveProfile,
    task: (id) => {
      go("service");
      editService(id);
      $("serviceForm").scrollIntoView();
    },

    unmatched: () =>
      detail(
        "Select Edit to assign a car",
        (current === "compare"
          ? source().filter(
              (b) =>
                !identify(b) &&
                (period === "all" || b.start.startsWith(period)),
            )
          : unresolved()
        )
          .map((b) =>
            buttons(
              "edit",
              "Edit • " +
                esc(b.carName + " " + b.clientName + " " + fmt(b.start)),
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
    span: (id) => {
      singleDay = id === "day";
      draw();
    },
    move: (n) => {
      anchor = +n ? shift(anchor, +n) : today();
      draw();
    },
    addDay: (id) => start(id, anchor + "T10:00", shift(anchor, 1) + "T10:00"),
    full: () => {
      root.classList.toggle("expanded");
      draw();
    },
    forget: () => {
      if (
        confirm(
          "Remove the setup key from this browser? Keep the original file.",
        )
      ) {
        localStorage.removeItem(device);
        location.reload();
      }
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
      const btn = e.target.closest("[data-do]"),
        track = e.target.closest("[data-track]");
      if (btn) {
        if ($("irisDialog").open) $("irisDialog").close();
        await actions[btn.dataset.do]?.(btn.dataset.id);
      } else if (track) {
        const h = Math.floor(
          (e.clientX - track.getBoundingClientRect().left) / 8,
        );
        const a =
          shift(anchor, Math.floor(h / 24)) +
          "T" +
          String(h % 24).padStart(2, "0") +
          ":00";
        start(track.dataset.track, a, shift(a.slice(0, 10), 1) + a.slice(10));
      }
    }),
  );
  document.addEventListener(
    "change",
    safe(async (e) => {
      const { id, value } = e.target;
      if (e.target.classList.contains("irisKey") && e.target.files[0]) {
        const text = await e.target.files[0].text();
        await unlock(text);
        localStorage[device] = text;
        location.reload();
        return;
      }
      if (!value) return;
      if (id === "range")
        period = value === "all" ? "all" : today().slice(0, 7);
      else if (id === "anchor") anchor = value;
      else if (id === "period") period = value;
      else if (id === "metric") metric = value;
      else if (id === "from") from = value;
      else if (id === "to") to = value;
      else return;
      draw();
    }),
  );
  async function update(section) {
    if (section === "bookings" && !plates.length) {
      await recognizeRoster(source());
      if (plates.length) {
        selectors();
        refresh();
        if (!$("view-finance").classList.contains("hidden"))
          renderFinanceDashboard();
      }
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
  setInterval(() => {
    if (ready && !document.hidden) {
      if (
        !["plan", "available"].includes(current) &&
        !root.querySelector("details[open]")
      )
        draw();
    }
  }, 60000);
  return {
    lock() {
      ready = false;
      seq++;
      unsub?.();
      key = null;
      plates = [];
      privateInfo = {};
      loaded.clear();
    },
    async init(uid) {
      device = "irisSetup-" + uid;
      try {
        if (localStorage[device]) await unlock(localStorage[device]);
      } catch {
        alert("Please load your original Iris-private.json in My vehicles.");
      }
      selectors();
      if (key && source().length) {
        refresh();
        if (!$("view-finance").classList.contains("hidden"))
          renderFinanceDashboard();
      }
      ready = true;
      $("privateHint").hidden = !!key;
      $("irisPhone").disabled = $("irisNotes").disabled = !key;
      listen();
      await update();
    },
    update,
    matchesBooking,
    bookingLabel,
    money,
    due,
    esc,
    vehicleCaption(record) {
      const id = linked(record, record.title || record.description);
      return id
        ? '<small class="vehicleCaption">' +
            esc(plate(id) || model(id)) +
            "</small>"
        : "";
    },
    change,
    identify,
    plate,
    model,
    leave() {
      root.classList.remove("expanded");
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
      $("irisCar").value = identify(b);
      $("unassignedName").textContent = identify(b)
        ? ""
        : "Original entry: " + b.carName;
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
        !b.returned &&
        identify(b) &&
        source()
          .filter(
            (c) =>
              !c.returned &&
              identify(c) === identify(b) &&
              c.start >= b.end &&
              c.start >= now(),
          )
          .sort((a, b) => a.start.localeCompare(b.start))[0];
      $("modalCarName").innerHTML = bookingLabel(b);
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
        (!b.returned && b.start <= now()
          ? buttons("returned", "Mark returned", b.id)
          : "") +
        buttons("cancel", "Delete", b.id, "danger") +
        "</div>";
    },
    async prepare(data, editId) {
      if (!synced()) throw Error("Wait for Firestore before saving.");
      if (data.end <= data.start) throw Error("Return must follow pickup.");
      const id = val("irisCar"),
        old = source().find((b) => b.id === editId);
      if (!id && (!old || identify(old))) throw Error("Choose a vehicle.");
      if (id && off(id) && identify(old || {}) !== id)
        throw Error("Vehicle is inactive.");
      if (
        id &&
        !old?.returned &&
        conflicts(id, data.start, data.end, editId).length &&
        !confirm(
          "Vehicle already reserved, overdue or in maintenance. Save overlapping booking anyway?",
        )
      )
        return false;
      if (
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
      if (!id && old) data.carName = old.carName;
      if (old && id === identify(old)) data.carName = old.carName || model(id);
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
