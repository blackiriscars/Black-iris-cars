import {
  doc,
  collection,
  onSnapshot,
  runTransaction,
  Timestamp,
  serverTimestamp,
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
const name = (id) => [model(id), plate(id)].filter(Boolean).join(" • ");
function identify(b) {
  if (cars.includes(b.vehicle)) return b.vehicle;
  const s = String(b.carName || "").toLowerCase();
  return (
    cars.find(
      (id) =>
        model(id).toLowerCase() === s ||
        (plate(id) && s.match(/\d{5,}/g)?.includes(plate(id).slice(0, 5))),
    ) || ""
  );
}
const matches = (text, term) =>
  String(text).toLowerCase().includes(term.trim().toLowerCase());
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
  people: "Customers",
  garage: "My vehicles",
  compare: "Compare vehicles",
  alerts: "Notifications",
  undo: "Activity & bin",
  find: "Search",
};
const icons = [
  "calendar-alt",
  "search",
  "users",
  "car",
  "chart-bar",
  "bell",
  "history",
  "search",
];
export function install(db, state, refresh) {
  const bucket = "iris_history",
    profiles = "iris_profiles";
  const allowed = [
    "admin_bookings",
    "service_memos",
    "general_expenses",
    "bank_transfers",
    profiles,
  ];
  let history = [],
    fleet = {},
    privateInfo = {},
    privacy = false,
    current = "",
    selected = "",
    period = today().slice(0, 7),
    anchor = today(),
    from = now(),
    to = shift(today(), 1) + now().slice(10),
    term = "",
    metric = "Revenue",
    lastEdit = "",
    editingVersion = "",
    ready = false;
  const off = (id) => fleet[id]?.inactive;
  const info = (b) => privateInfo[b.privateBox] || {};
  const bookName = (b) => name(identify(b)) || b.carName;
  const source = () => state().bookings;
  const tasks = () => state().tasks;
  const buttons = (action, title, id = "", cls = "") =>
    '<button type="button" aria-label="' +
    esc(
      { find: "Search", alerts: "Notifications" }[id] ||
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
      : '<label class="irisPanel block">Load Iris-private.json once on this trusted device to show plates and unlock private fields, history and recovery.<input class="irisKey" type="file" accept=".json"></label>';
  const tools =
    buttons("go", "Planning", "plan") +
    buttons("go", "Availability", "available") +
    buttons("new", "＋ Booking", "", "primary");
  const loaded = new Set();
  const synced = () => loaded.size === 3;
  const ops = $("irisOps"),
    home = $("irisHome");
  const root = $("view-tools");
  const nav = $("nav-dashboard").parentElement;
  nav.insertAdjacentHTML(
    "afterend",
    Object.entries(labels)
      .map(
        ([k, t], i) =>
          '<li><button class="nav-item w-full flex gap-3 items-center px-6 py-3 hover:bg-indigo-800" data-do="go" data-id="' +
          k +
          '"><i class="fas fa-' +
          icons[i] +
          ' w-5"></i>' +
          t +
          "</button></li>",
      )
      .join("") +
      '<li class="px-6">' +
      buttons("dark", "Light / dark") +
      buttons("forget", "Forget device") +
      "</li>",
  );
  document
    .querySelectorAll("body>header,main>header")
    .forEach((h) =>
      h.insertAdjacentHTML(
        "beforeend",
        '<div class="irisTop">' +
          buttons("go", '<i class="fa fa-search"></i>', "find") +
          buttons("go", '<i class="fa fa-bell"></i>', "alerts") +
          buttons("privacy", '<i class="fa fa-eye-slash"></i> Privacy') +
          "</div>",
      ),
    );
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
  form.addEventListener("input", quote);
  form.addEventListener("reset", () => {
    lastEdit = "";
    setTimeout(quote);
  });
  function go(page) {
    root.classList.remove("expanded");
    if (privacy && !["plan", "available"].includes(page)) return;
    current = page;
    selected = "";
    term = "";
    switchTab(labels[page] ? "tools" : page);
    if (labels[page]) $("desktopTitle").textContent = labels[page];
    root.innerHTML = "";
    root.parentElement.scrollTop = 0;
    draw();
  }
  function open(id) {
    if (!privacy) openBookingModal(id);
  }
  function start(id = "", a = "", b = "") {
    if (privacy) return;
    if (
      (lastEdit || val("memoClient")) &&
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
    form.scrollIntoView();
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
      if (t.vehicle === id && t.until && t.status !== "done")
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
            (privacy ? "" : buttons("unmatched", "Match now")),
        )
      : "";
  }
  function row(b, detail = "") {
    return buttons(
      "open",
      "<strong>" +
        esc(bookName(b)) +
        "</strong><br>" +
        esc(fmt(b.start) + " → " + fmt(b.end)) +
        (privacy
          ? ""
          : "<br>" +
            esc(
              [b.clientName, b.contractNumber, b.location]
                .filter(Boolean)
                .join(" · "),
            ) +
            " · " +
            money(due(b)) +
            " due" +
            detail),
      b.id,
      "line",
    );
  }
  function schedule(day) {
    const events = [];
    for (const b of source())
      if (!b.returned)
        for (const k of ["start", "end"])
          if (b[k]?.startsWith(day)) events.push({ b, k, time: b[k] });
    return (
      events
        .sort((a, b) => a.time.localeCompare(b.time))
        .map(({ b, k, time }) => {
          const next =
            identify(b) &&
            source()
              .filter(
                (c) =>
                  !c.returned &&
                  identify(c) === identify(b) &&
                  c.start >= b.end,
              )
              .sort((a, b) => a.start.localeCompare(b.start))[0];
          return (
            '<div class="event"><b>' +
            esc(time.slice(11, 16)) +
            "<br><small>" +
            (k === "start" ? "Pickup" : "Return") +
            "</small></b>" +
            row(
              b,
              "<br>" +
                esc(info(b).phone || "") +
                (k === "end"
                  ? "<br>Deposit " +
                    (b.refunded ? "refunded" : money(b.depositAmount || 0)) +
                    " · Next " +
                    (next ? fmt(next.start) : "—")
                  : ""),
            ) +
            "</div>"
          );
        })
        .join("") || empty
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
                fmt(t.dueDate) + " • " + name(t.vehicle) + " " + t.description,
              ),
              t.id,
              "line",
            ),
          )
          .join("") || empty
    );
  }
  function dashboard() {
    const data = source(),
      d = today(),
      up = data.filter((b) => !b.returned);
    const cards = [
      ["Vehicles", 11],
      ...["Available", "Rented", "Maintenance"].map((k) => [
        k,
        cars.filter((id) => status(id) === k).length,
      ]),
      ["Pickups", up.filter((b) => b.start.startsWith(d)).length],
      ["Returns", up.filter((b) => b.end.startsWith(d)).length],
      ["Overdue", up.filter((b) => b.end < now()).length],
      ["Unpaid", money(sum(data, due))],
    ];
    ops.innerHTML =
      '<div class="irisActions">' +
      tools +
      "</div>" +
      (!key ? setup() : "") +
      panel("Today · " + fmt(d + "T12:00").split(",")[0], schedule(d)) +
      grid(
        cards
          .slice(0, privacy ? 7 : 8)
          .map(([k, n]) =>
            buttons(
              "card",
              k +
                "<strong>" +
                (!synced() || (k === "Available" && unresolved().length)
                  ? "Check"
                  : n) +
                "</strong>",
              k,
              "tile",
            ),
          )
          .join(""),
      );
    home.innerHTML = privacy
      ? ""
      : warning() +
        panel("Tomorrow", schedule(shift(d, 1))) +
        panel("Alerts & upcoming reminders", alerts()) +
        panel(
          "Fleet performance",
          buttons("go", "Compare all vehicles", "compare") +
            "<p>Future booked value • " +
            money(
              sum(
                up.filter((b) => b.start > now()),
                total,
              ),
            ) +
            "</p>" +
            chart(stats(), "Revenue") +
            chart(stats(), "Expenses"),
        );
  }
  function planning() {
    let out =
      '<div class="irisActions">' +
      buttons("move", "‹", "-7") +
      '<input type="date" id="anchor" value="' +
      anchor +
      '">' +
      buttons("move", "›", "7") +
      buttons("move", "Today", "0") +
      buttons("full", "Full screen") +
      "</div>" +
      warning();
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
      '<p class="quiet">Tap an empty hour to book. Amber edge = unpaid. Red = overdue. Orange = maintenance.</p><div class="timeline">' +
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
          const text = privacy
            ? "Busy"
            : b.task
              ? b.task.description
              : b.clientName;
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
                  : "#4338ca") +
            ";border-left:5px solid " +
            (!privacy && due(b) ? "#fbbf24" : "transparent") +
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
        name(id) + (off(id) ? " • Off" : ""),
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
                name(id) + "<br><strong>" + msg + "</strong>",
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
  function stats() {
    const a = period + "-01",
      z = shift(
        a,
        new Date(+period.slice(0, 4), +period.slice(5), 0).getDate(),
      );
    return cars.map((id) => {
      const bookings = source().filter((b) => identify(b) === id);
      const rentals = bookings.filter((b) => b.start.startsWith(period));
      const Revenue = sum(rentals, total);
      const Expenses = sum(
        state().expenses.filter(
          (e) => e.vehicle === id && e.date.startsWith(period),
        ),
        (e) => e.amount,
      );
      const Maintenance = sum(
        tasks().filter(
          (t) =>
            t.vehicle === id &&
            t.status === "done" &&
            t.dueDate.startsWith(period),
        ),
        (t) => t.cost,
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
      const count = (ms(z) - ms(a)) / DAY;
      const purchased = fleet[id]?.price;
      const net =
        sum(
          bookings.filter((b) => b.returned),
          total,
        ) -
        sum(
          state().expenses.filter((e) => e.vehicle === id),
          (e) => e.amount,
        ) -
        sum(
          tasks().filter((t) => t.vehicle === id && t.status === "done"),
          (t) => t.cost,
        );
      return {
        id,
        Revenue,
        Maintenance,
        Expenses: Expenses + Maintenance,
        Profit: Revenue - Expenses - Maintenance,
        Occupancy: Math.round((100 * used.size) / count),
        "Unused days": count - used.size,
        "Daily rate": Revenue / Math.max(1, sum(rentals, days)),
        Recovery: +purchased ? Math.round((net * 100) / purchased) : null,
      };
    });
  }
  function chart(list, k) {
    const max = Math.max(1, ...list.map((x) => Math.abs(x[k])));
    return (
      "<h3>" +
      k +
      " · " +
      period +
      "</h3>" +
      list
        .map((x) =>
          buttons(
            "profile",
            "<span>" +
              name(x.id) +
              "</span><b>" +
              (x[k] == null
                ? "—"
                : ["Occupancy", "Recovery"].includes(k)
                  ? x[k] + "%"
                  : k === "Unused days"
                    ? x[k]
                    : money(x[k])) +
              '</b><i style="width:' +
              (Math.abs(x[k]) * 100) / max +
              "%;background:" +
              (x[k] < 0 ? "#be123c" : "#6366f1") +
              '"></i>',
            x.id,
            "bar",
          ),
        )
        .join("")
    );
  }
  function compare() {
    return panel(
      "Compare vehicles",
      '<div class="irisActions"><input type="month" id="period" value="' +
        period +
        '"><select id="metric">' +
        Object.keys(stats()[0])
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
        "</select></div>" +
        chart(stats(), metric) +
        '<p class="quiet">Estimates only. Booked value by pickup month, linked expenses and completed service costs by due month. Enter each cost once. Occupancy counts calendar days touched. Recovery uses all returned rentals less linked costs against purchase price. Unmatched records excluded. Finance Reports remains authoritative.</p>',
    );
  }
  function garage() {
    if (!selected)
      return (
        setup() +
        warning() +
        cars
          .map((id) =>
            buttons("profile", name(id) + "<br>" + status(id), id, "line"),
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
        name(id),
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
          stats().find((r) => r.id === id).Occupancy +
          "% occupied in " +
          period +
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
          .filter((t) => t.vehicle === id)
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
  function searchResults() {
    const match = (b) =>
      matches(
        [
          b.clientName,
          info(b).phone,
          b.contractNumber,
          bookName(b),
          b.location,
        ].join(" "),
        term,
      );
    const list = source()
      .filter(match)
      .sort((a, b) => b.start.localeCompare(a.start));
    if (current === "find")
      return (
        cars
          .filter((id) => matches(name(id), term))
          .map((id) => buttons("profile", name(id), id, "line"))
          .join("") + list.map((b) => row(b)).join("")
      );
    const groups = new Map();
    for (const b of list) {
      const k =
        info(b).phone?.replace(/\D/g, "") ||
        b.clientName?.trim().toLowerCase() ||
        b.id;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(b);
    }
    return (
      '<p class="quiet">Grouped by phone when available, otherwise by name. Names can coincide.</p>' +
      Array.from(
        groups.values(),
        (bs) =>
          '<details class="irisPanel"><summary>' +
          esc(bs[0].clientName) +
          " " +
          esc(info(bs[0]).phone) +
          " • " +
          sum(bs, days) +
          " days • " +
          money(sum(bs, due)) +
          " due</summary>" +
          bs
            .map((b) =>
              row(
                b,
                "<br>" + money(b.price || 0) + "/day • " + esc(info(b).notes),
              ),
            )
            .join("") +
          "</details>",
      ).join("")
    );
  }
  // Keep recovery copies encrypted. Preserve Firestore timestamps through JSON.
  const pack = (x) =>
    JSON.stringify(x, function (k, v) {
      return this[k] instanceof Timestamp
        ? { irisTime: [this[k].seconds, this[k].nanoseconds] }
        : v;
    });
  const unpack = (s) =>
    JSON.parse(s, (_, v) =>
      v?.irisTime && Array.isArray(v.irisTime)
        ? new Timestamp(...v.irisTime)
        : v,
    );
  const canon = (x) =>
    JSON.stringify(JSON.parse(pack(x)), (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
          )
        : v,
    );
  async function change(ref, patch, create = false) {
    requireKey();
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref),
        old = snap.data();
      if (
        old &&
        patch &&
        ref.parent.id === "admin_bookings" &&
        patch.start &&
        editingVersion !== canon(old)
      )
        throw Error("This reservation changed. Reopen it before saving.");
      if (!old && !create) throw Error("Record no longer exists.");
      const rev = crypto.randomUUID();
      if (old) {
        const item = {
          collection: ref.parent.id,
          id: ref.id,
          old: pack(old),
          rev,
          deleted: !patch,
        };
        const box = await seal(item);
        tx.set(doc(collection(db, bucket)), { box, at: serverTimestamp() });
      }
      if (patch) tx.set(ref, { ...patch, irisRev: rev }, { merge: true });
      else tx.delete(ref);
    });
  }
  async function restore(id, purge = false) {
    const h = history.find((x) => x.id === id);
    if (
      !h ||
      !confirm(
        purge
          ? "Permanently erase this recovery copy?"
          : "Restore this version? Check planning for conflicts afterward.",
      )
    )
      return;
    await runTransaction(db, async (tx) => {
      const ref = doc(db, bucket, id),
        snap = await tx.get(ref);
      if (snap.data()?.box !== h.box) throw Error("History changed.");
      if (!purge) {
        const a = h.item;
        if (!allowed.includes(a.collection)) throw Error("Unknown collection");
        const target = doc(db, a.collection, a.id),
          live = await tx.get(target);
        if (a.deleted ? live.exists() : live.data()?.irisRev !== a.rev)
          throw Error("A newer version exists. Undo the latest change first.");
        tx.set(target, unpack(a.old));
      }
      tx.delete(ref);
    });
  }
  function log() {
    const section = (deleted) =>
      history
        .filter((h) => h.item.deleted === deleted)
        .map((h) => {
          const a = h.item,
            b = unpack(a.old);
          const detail =
            a.collection === profiles
              ? "Vehicle profile"
              : Object.entries(b)
                  .filter(([k]) => !["privateBox", "irisRev"].includes(k))
                  .map(
                    ([k, v]) =>
                      k +
                      " • " +
                      (v instanceof Timestamp
                        ? v.toDate().toLocaleString()
                        : v),
                  )
                  .join("\n");
          return (
            '<details class="irisPanel"><summary>' +
            esc(
              [
                a.collection,
                b.clientName || b.description || b.title || name(a.id),
                h.at.toDate().toLocaleString(),
              ].join(" • "),
            ) +
            "</summary><pre>" +
            esc(detail) +
            "</pre>" +
            buttons("restore", deleted ? "Restore" : "Undo", h.id) +
            buttons("purge", "Delete forever", h.id) +
            "</details>"
          );
        })
        .join("") || empty;
    return (
      setup() +
      panel(
        "Recycle bin",
        "Copies expire after 30 days when this panel runs." + section(true),
      ) +
      panel("Previous values · 30 days", section(false))
    );
  }
  let unsub = [],
    seq = 0,
    device = "",
    historySeq = 0,
    profileSeq = 0;
  function listen() {
    unsub.forEach((f) => f());
    unsub = [];
    const generation = ++seq;
    unsub.push(
      onSnapshot(
        collection(db, profiles),
        async (snap) => {
          const version = ++profileSeq,
            updated = {};
          for (const d of snap.docs)
            updated[d.id] = key
              ? await unseal(d.data().box)
              : { inactive: d.data().inactive };
          if (generation === seq && version === profileSeq) {
            fleet = updated;
            loaded.add("profiles");
            draw();
          }
        },
        alertError,
      ),
    );
    if (key)
      unsub.push(
        onSnapshot(
          collection(db, bucket),
          async (snap) => {
            const version = ++historySeq,
              list = [];
            for (const d of snap.docs) {
              const { at, box } = d.data();
              if (!at) continue;
              try {
                const item = await unseal(box);
                list.push({ at, box, item, id: d.id });
              } catch {
                continue;
              }
            }
            if (generation === seq && version === historySeq) {
              history = list.sort((a, b) => b.at.toMillis() - a.at.toMillis());
              draw();
              cleanup();
            }
          },
          alertError,
        ),
      );
  }
  const cleaning = new Set();
  function cleanup() {
    for (const h of history)
      if (Date.now() - h.at.toMillis() > 30 * DAY && !cleaning.has(h.id)) {
        cleaning.add(h.id);
        runTransaction(db, async (tx) => {
          const r = doc(db, bucket, h.id),
            s = await tx.get(r);
          if (s.data()?.box === h.box && s.data().at.isEqual(h.at))
            tx.delete(r);
        })
          .catch(alertError)
          .finally(() => cleaning.delete(h.id));
      }
  }
  function draw(force = false) {
    if (!ready) return;
    dashboard();
    if (root.classList.contains("hidden") || !labels[current]) return;
    if (
      !force &&
      ((current === "garage" && selected) ||
        ["find", "people"].includes(current)) &&
      root.querySelector("h2")
    ) {
      if ($("irisResults")) $("irisResults").innerHTML = searchResults();
      return;
    }
    const parts = {
      plan: planning,
      available: availability,
      garage,
      compare,
      undo: log,
      alerts: () =>
        buttons("go", "＋ Task or reminder", "service") +
        panel("Today", schedule(today())) +
        panel("Overdue & reminders", alerts()),
      find: () =>
        '<input type="search" id="irisQuery" placeholder="Search name, phone, plate or contract" value="' +
        esc(term) +
        '"><div id="irisResults">' +
        searchResults() +
        "</div>",
    };
    parts.people = parts.find;
    root.innerHTML = "<h2>" + labels[current] + "</h2>" + parts[current]();
  }
  function detail(title, content) {
    $("irisDialog").innerHTML =
      buttons("close", "Close") + panel(esc(title), content);
    $("irisDialog").showModal();
  }
  function card(k) {
    if (k === "Vehicles") return go("garage");
    if (["Available", "Rented", "Maintenance"].includes(k))
      return detail(
        k,
        cars
          .filter((id) => status(id) === k)
          .map((id) => buttons("profile", name(id), id, "line"))
          .join("") || empty,
      );
    const data = source().filter((b) =>
      k === "Unpaid"
        ? due(b) > 0
        : !b.returned &&
          (k === "Overdue"
            ? b.end < now()
            : b[k === "Returns" ? "end" : "start"].startsWith(today())),
    );
    detail(k, data.map((b) => row(b)).join("") || empty);
  }
  const actions = {
    go,
    open,
    card,
    returned: async (id) => {
      await markReturned(id);
      closeBookingModal();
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
    restore,
    purge: (id) => restore(id, true),
    unmatched: () =>
      detail(
        "Select Edit to assign a car",
        unresolved()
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
    edit: (id) => editMemo(id),
    cancel: (id) => deleteMemo(id),
    close: () => {},
    move: (n) => {
      anchor = +n ? shift(anchor, +n) : today();
      draw();
    },
    full: () => root.classList.toggle("expanded"),
    dark: () => {
      localStorage.irisDark = document.documentElement.classList.toggle(
        "irisNight",
      )
        ? "1"
        : "0";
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
    privacy: () => {
      privacy = !privacy;
      closeBookingModal();
      document.body.classList.toggle("irisPrivate", privacy);
      document
        .querySelectorAll("[data-do=privacy]")
        .forEach(
          (el) => (el.textContent = privacy ? "Exit privacy" : "Privacy"),
        );
      go("available");
    },
  };
  document.addEventListener(
    "click",
    safe(async (e) => {
      const btn = e.target.closest("[data-do]"),
        track = e.target.closest("[data-track]");
      if (btn) {
        if ($("irisDialog").open) $("irisDialog").close();
        if (
          privacy &&
          !["privacy", "go", "move", "full"].includes(btn.dataset.do)
        )
          return;
        await actions[btn.dataset.do]?.(btn.dataset.id);
      } else if (track && !privacy) {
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
      if (id === "anchor") anchor = value;
      else if (id === "period") period = value;
      else if (id === "metric") metric = value;
      else if (id === "from") from = value;
      else if (id === "to") to = value;
      else return;
      draw();
    }),
  );
  root.oninput = (e) => {
    if (e.target.id === "irisQuery") {
      term = e.target.value;
      $("irisResults").innerHTML = searchResults();
    }
  };
  document.documentElement.classList.toggle(
    "irisNight",
    localStorage.irisDark === "1",
  );
  async function update(section) {
    if (section) loaded.add(section);
    if (key)
      for (const b of source())
        if (b.privateBox && !privateInfo[b.privateBox])
          privateInfo[b.privateBox] = await unseal(b.privateBox);
    draw();
  }
  setInterval(() => {
    if (ready && !document.hidden) {
      cleanup();
      if (!["plan", "available"].includes(current)) draw();
    }
  }, 60000);
  return {
    lock() {
      ready = false;
      seq++;
      unsub.forEach((f) => f());
      key = null;
      plates = [];
      privateInfo = {};
      history = [];
    },
    async init(uid) {
      device = "irisSetup-" + uid;
      if (localStorage[device]) await unlock(localStorage[device]);
      selectors();
      ready = true;
      listen();
      await update();
    },
    update,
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
      lastEdit = b.id;
      const { id, ...original } = b;
      editingVersion = canon(original);
      $("irisCar").value = identify(b);
      $("irisPhone").value = info(b).phone || "";
      $("irisNotes").value = info(b).notes || "";
      $("irisRefund").checked = !!b.refunded;
      quote();
      form.scrollIntoView();
    },
    modal(b) {
      $("irisDetail").innerHTML =
        esc(
          [
            name(identify(b)),
            info(b).phone,
            info(b).notes,
            b.refunded ? "Deposit refunded" : "",
          ]
            .filter(Boolean)
            .join(" • "),
        ) +
        "<br>" +
        buttons("edit", "Edit / extend", b.id) +
        buttons("cancel", "Cancel booking", b.id) +
        (!b.returned && b.start <= now()
          ? buttons("returned", "Mark returned", b.id)
          : "");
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
      if (old?.privateBox && !privateInfo[old.privateBox])
        throw Error("Unlock private fields before editing.");
      data.vehicle = id;
      data.refunded = $("irisRefund").checked;
      if (val("irisPhone") || val("irisNotes") || old?.privateBox)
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
