const $ = (id) => document.getElementById(id);
const REASONS = { name: "Name", camera: "Camera", microphone: "Microphone" };
const CATEGORIES = { bug: "Bug", suggestion: "Suggestion", complaint: "Complaint" };
const timeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const numberFormat = new Intl.NumberFormat("en");

const FIRST = { sort: "time", dir: "desc", page: 1 };
/** Counts every load, of any page, so an answer that comes late never replaces a newer one. */
let latest = 0;

/** The edge of a day on this computer's clock: its start, or the start of the next one. */
function dayEdge(value, days) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + days).toISOString();
}

async function get(path) {
  const response = await fetch(path);
  // The session ran out: the server answers the same address with the sign-in page.
  if (response.status === 401) location.reload();
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

/** A change. The answer's body is returned with its status, so the page can say what happened. */
async function post(path, body) {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  if (response.status === 401) location.reload();
  const answer = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, body: answer };
}

/** Text only. Names come from players, so nothing here may ever be read as HTML. */
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function cell(...children) {
  const node = element("td");
  node.append(...children);
  return node;
}

/** The time, as the link that opens one report or message. */
function linkTo(address, item) {
  const link = element("a");
  link.href = address;
  link.append(timeOf(item));
  return link;
}

/** The whole row opens its link. The link is what the keyboard and "open in new tab" use. */
function opens(line, link) {
  line.addEventListener("click", (event) => {
    if (event.target.closest("a") || String(getSelection())) return;
    open(link.href);
  });
  return line;
}

/** The start of what someone wrote, on one line, in its own direction. */
function preview(text) {
  const node = element("div", text, "preview");
  node.dir = "auto";
  return node;
}

/** Names repeat and change, so the start of the device ID shows when it is the same person. */
function person(name, key) {
  // The name keeps its own direction, and a Hebrew or Arabic one still starts where the others do.
  const label = element("div", undefined, "name");
  label.append(element("bdi", name));
  const id = element("span", key.slice(0, 8), "id");
  id.title = `Device ID ${key}`;
  return cell(label, id);
}

function reportRow(report) {
  const line = element("tr");
  const link = linkTo(`/reports/${encodeURIComponent(report.id)}`, report);
  line.append(
    cell(link),
    person(report.reportedName, report.reportedKey),
    cell(reasonOf(report)),
    cell(preview(report.note ?? "")),
    person(report.reporterName, report.reporterKey),
    cell(element("span", report.tableId, "id")),
  );
  return opens(line, link);
}

function timeOf(report) {
  const time = element("time", timeFormat.format(new Date(report.createdAt)));
  time.dateTime = report.createdAt;
  return time;
}

function reasonOf(report) {
  return element("span", REASONS[report.reason] ?? report.reason, "tag");
}

function messageRow(message) {
  const line = element("tr");
  const link = linkTo(`/support/${encodeURIComponent(message.id)}`, message);
  const name = element("div", undefined, "name");
  name.append(element("bdi", message.name));
  line.append(cell(link), cell(name), cell(element("bdi", message.email)), cell(categoryOf(message)), cell(preview(message.message)));
  return opens(line, link);
}

function categoryOf(message) {
  return element("span", CATEGORIES[message.category] ?? message.category, "tag");
}

/**
 * One section's list: its filters, sorting and pages. `items` is the name the server's answer gives the rows,
 * and also what the page calls them.
 */
function createList(main, { path, items, one, row }) {
  const part = (selector) => main.querySelector(selector);
  const filters = part(".filters");
  const heads = [...main.querySelectorAll("th[data-sort]")];
  const previous = part(".previous");
  const next = part(".next");
  let view = { ...FIRST };

  function query() {
    const form = new FormData(filters);
    const params = new URLSearchParams({ sort: view.sort, dir: view.dir, page: String(view.page) });
    for (const [name, raw] of form) {
      const value = raw.trim();
      if (!value) continue;
      params.set(name, name === "from" ? dayEdge(value, 0) : name === "to" ? dayEdge(value, 1) : value);
    }
    return params;
  }

  function say(text) {
    part(".message").textContent = text;
    part(".message").hidden = !text;
  }

  function filtered() {
    return [...new FormData(filters).values()].some((value) => value.trim());
  }

  async function load() {
    const turn = ++latest;
    for (const head of heads) {
      const active = head.dataset.sort === view.sort;
      if (active) head.setAttribute("aria-sort", view.dir === "asc" ? "ascending" : "descending");
      else head.removeAttribute("aria-sort");
    }
    try {
      const result = await get(`${path}?${query()}`);
      if (turn !== latest) return;
      view.page = result.page;
      part(".rows").replaceChildren(...result[items].map(row));
      say(result.total ? "" : filtered() ? `No ${items} match these filters.` : `No ${items} yet.`);
      part(".count").textContent = count(result.total, one, items);
      part(".page").textContent = `Page ${result.page} of ${result.pages}`;
      previous.disabled = result.page <= 1;
      next.disabled = result.page >= result.pages;
    } catch {
      if (turn !== latest) return;
      part(".rows").replaceChildren();
      part(".count").textContent = "";
      part(".page").textContent = "";
      previous.disabled = true;
      next.disabled = true;
      say(`Couldn't load the ${items}. Refresh the page to try again.`);
    }
  }

  let typing;
  filters.addEventListener("input", (event) => {
    clearTimeout(typing);
    view.page = 1;
    typing = setTimeout(load, event.target.name === "search" ? 250 : 0);
  });
  filters.addEventListener("submit", (event) => event.preventDefault());
  filters.addEventListener("reset", () => {
    clearTimeout(typing);
    view = { ...FIRST };
    // The fields are emptied just after this event.
    setTimeout(load);
  });
  for (const head of heads) {
    head.querySelector("button").addEventListener("click", () => {
      const sort = head.dataset.sort;
      const dir = sort === view.sort ? (view.dir === "asc" ? "desc" : "asc") : sort === "time" ? "desc" : "asc";
      view = { sort, dir, page: 1 };
      void load();
    });
  }
  previous.addEventListener("click", () => { view.page -= 1; void load(); });
  next.addEventListener("click", () => { view.page += 1; void load(); });
  return load;
}

$("sign-out").addEventListener("click", async () => {
  await fetch("/auth/logout", { method: "POST" });
  location.reload();
});

/** Pairs of a label and its value, where a value is text or an element. */
function facts(list, pairs) {
  list.replaceChildren(...pairs.map(([label, value]) => {
    const group = element("div");
    const answer = element("dd");
    answer.append(value);
    group.append(element("dt", label), answer);
    return group;
  }));
}

function names(list, current) {
  const others = list.filter((name) => name !== current);
  const line = element("span");
  others.forEach((name, i) => line.append(i ? ", " : "", element("bdi", name)));
  return others.length ? line : "None";
}

const count = (n, one, many) => `${numberFormat.format(n)} ${n === 1 ? one : many}`;

async function loadReport(id) {
  const turn = ++latest;
  const message = $("report-message");
  $("report-body").hidden = true;
  message.hidden = true;
  $("report-title").textContent = "Report";
  let result;
  try {
    result = await get(`/api/reports/${encodeURIComponent(id)}`);
  } catch {
    result = undefined;
  }
  if (turn !== latest) return;
  if (!result) {
    message.textContent = result === null ? "This report doesn't exist." : "Couldn't load the report. Refresh the page to try again.";
    message.hidden = false;
    return;
  }
  const { report, others, reported, reporter } = result;
  $("report-title").replaceChildren("Report about ", element("bdi", report.reportedName));
  $("report-note").textContent = report.note ?? "The player didn't write a note.";
  $("report-note").classList.toggle("empty", !report.note);
  facts($("report-facts"), [["Reason", reasonOf(report)], ["Time", timeOf(report)], ["Table", element("span", report.tableId, "id")]]);
  facts($("reported-facts"), [
    ["Name", element("bdi", report.reportedName)],
    ["Other names used", names(reported.names, report.reportedName)],
    ["Reported", `${count(reported.reports, "time", "times")} by ${count(reported.reporters, "player", "players")}`],
    ["Device ID", element("span", report.reportedKey, "id")],
  ]);
  facts($("reporter-facts"), [
    ["Name", element("bdi", report.reporterName)],
    ["Other names used", names(reporter.names, report.reporterName)],
    ["Has sent", `${count(reporter.reports, "report", "reports")} about ${count(reporter.players, "player", "players")}`],
    ["Device ID", element("span", report.reporterKey, "id")],
  ]);
  showActions(report, result.moderation);
  $("others").replaceChildren(...others.map(reportRow));
  const more = reported.reports - 1 - others.length;
  $("others-message").textContent = !others.length ? "No other reports about this player." : more > 0 ? `${numberFormat.format(more)} older ones are not shown.` : "";
  $("others-message").hidden = !$("others-message").textContent;
  $("report-body").hidden = false;
}

// ---- Actions on a report: they go to the table service through this site's /api.

let acting = null;

function showActions(report, moderation) {
  acting = { report, moderation };
  const { table, deviceBanned, hostBanned, actions } = moderation;
  $("actions-off").hidden = actions;
  $("actions-result").textContent = "";
  $("act-note").value = "";
  facts($("table-facts"), [
    ["Table", table.open ? "Open now" : "Closed"],
    ["Reported player", table.open ? (table.seated ? "Still seated" : "Not seated") : "—"],
    ["Opened by", table.hostEmail ? element("span", table.hostEmail, "id") : "—"],
    ["Device", deviceBanned ? "Banned" : "Not banned"],
    ...(table.hostEmail ? [["Host account", hostBanned ? "Banned" : "Not banned"]] : []),
  ]);
  $("act-remove").disabled = !actions || !table.seated;
  $("act-close").disabled = !actions || !table.open;
  $("act-ban-device").textContent = deviceBanned ? "Lift the device ban" : "Ban this device";
  $("act-ban-device").disabled = !actions;
  $("act-ban-host").hidden = !table.hostEmail;
  $("act-ban-host").textContent = hostBanned ? "Lift the host’s account ban" : "Ban the host’s account";
  $("act-ban-host").disabled = !actions || !table.hostEmail;
}

const ERRORS = { 404: "That table is already closed.", 409: "The debug table stays open: store reviewers use it.", 503: "Actions are off on this admin service." };

async function act(question, path, body, done) {
  if (!acting || !confirm(question)) return;
  const buttons = [...document.querySelectorAll("#actions button")];
  for (const button of buttons) button.disabled = true;
  let result;
  try {
    result = await post(path, body);
  } catch {
    result = { ok: false, status: 0, body: {} };
  }
  const id = acting.report.id;
  await loadReport(id);
  $("actions-result").textContent = result.ok ? done(result.body) : ERRORS[result.status] ?? "That didn't work. Try again in a moment.";
}

$("act-remove").addEventListener("click", () => {
  const { report } = acting;
  void act(`Remove ${report.reportedName} from table ${report.tableId}? The table gets a new password.`,
    `/api/tables/${encodeURIComponent(report.tableId)}/remove`, { deviceId: report.reportedKey },
    (body) => `Removed from ${count(body.removed ?? 0, "seat", "seats")}.`);
});
$("act-close").addEventListener("click", () => {
  const { report } = acting;
  void act(`Close table ${report.tableId} for everyone at it?`, `/api/tables/${encodeURIComponent(report.tableId)}/close`, {},
    () => "The table is closed.");
});
$("act-ban-device").addEventListener("click", () => {
  const { report, moderation } = acting;
  const note = $("act-note").value.trim();
  if (moderation.deviceBanned) {
    void act("Lift the ban on this device?", "/api/bans/remove", { kind: "device", value: report.reportedKey }, () => "The ban is lifted.");
    return;
  }
  void act(`Ban the device ${report.reportedName} used? It leaves every table now and can't sit at one again.`,
    "/api/bans", { kind: "device", value: report.reportedKey, ...(note ? { note } : {}) },
    (body) => `Banned. Removed from ${count(body.seats ?? 0, "seat", "seats")}.`);
});
$("act-ban-host").addEventListener("click", () => {
  const { moderation } = acting;
  const email = moderation.table.hostEmail;
  const note = $("act-note").value.trim();
  if (moderation.hostBanned) {
    void act(`Lift the ban on ${email}?`, "/api/bans/remove", { kind: "account", value: email }, () => "The ban is lifted.");
    return;
  }
  void act(`Ban ${email}? Their open tables close, they are signed out, and they can't open a table again.`,
    "/api/bans", { kind: "account", value: email, ...(note ? { note } : {}) },
    (body) => `Banned. ${count(body.tables ?? 0, "table", "tables")} closed.`);
});

// ---- Support

async function loadMessage(id) {
  const turn = ++latest;
  const problem = $("support-problem");
  $("support-body").hidden = true;
  problem.hidden = true;
  $("support-title").textContent = "Message";
  let result;
  try {
    result = await get(`/api/support/${encodeURIComponent(id)}`);
  } catch {
    result = undefined;
  }
  if (turn !== latest) return;
  if (!result) {
    problem.textContent = result === null ? "This message doesn't exist." : "Couldn't load the message. Refresh the page to try again.";
    problem.hidden = false;
    return;
  }
  const { message } = result;
  $("support-title").replaceChildren("Message from ", element("bdi", message.name));
  $("support-text").textContent = message.message;
  facts($("support-facts"), [["Category", categoryOf(message)], ["Time", timeOf(message)], ["Email", element("bdi", message.email)]]);
  // Encoded whole, so an address can't add a copy or a subject of its own to the reply.
  $("support-reply").href = `mailto:${encodeURIComponent(message.email).replaceAll("%40", "@")}?subject=${encodeURIComponent("Your message to LOOCHKA")}`;
  $("support-body").hidden = false;
}

// ---- Bans

const KINDS = { device: "Device", account: "Account" };

/** `said` is what the last action did, shown over the fresh list. */
async function loadBans(said = "") {
  const turn = ++latest;
  let result;
  try {
    result = await get("/api/bans");
  } catch {
    result = null;
  }
  if (turn !== latest) return;
  const message = $("bans-message");
  if (!result) {
    $("ban-rows").replaceChildren();
    $("bans-count").textContent = "";
    message.textContent = "Couldn't load the bans. Refresh the page to try again.";
    message.hidden = false;
    return;
  }
  $("ban-form").querySelector("button").disabled = !result.actions;
  $("ban-result").textContent = result.actions ? said : "Actions are off: set TABLE_URL and MODERATION_TOKEN on the admin service.";
  $("bans-count").textContent = count(result.bans.length, "ban", "bans");
  $("ban-rows").replaceChildren(...result.bans.map((ban) => {
    const line = element("tr");
    const time = element("time", timeFormat.format(new Date(ban.createdAt)));
    time.dateTime = ban.createdAt;
    const lift = element("button", "Lift", "quiet");
    lift.type = "button";
    lift.disabled = !result.actions;
    lift.addEventListener("click", async () => {
      if (!confirm(`Lift the ban on ${ban.value}?`)) return;
      const answer = await post("/api/bans/remove", { kind: ban.kind, value: ban.value }).catch(() => ({ ok: false }));
      void loadBans(answer.ok ? "The ban is lifted." : "That didn't work. Try again in a moment.");
    });
    const note = element("div", ban.note ?? "", "preview");
    note.dir = "auto";
    line.append(cell(time), cell(element("span", KINDS[ban.kind] ?? ban.kind, "tag")), cell(element("span", ban.value, "id")), cell(note), cell(ban.createdBy ?? ""), cell(lift));
    return line;
  }));
  message.textContent = result.bans.length ? "" : "Nobody is banned.";
  message.hidden = !message.textContent;
}

$("ban-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  const kind = form.get("kind");
  const value = String(form.get("value")).trim();
  const note = String(form.get("note")).trim();
  if (!value || !confirm(`Ban ${value}?`)) return;
  const answer = await post("/api/bans", { kind, value, ...(note ? { note } : {}) }).catch(() => ({ ok: false, status: 0 }));
  const said = answer.ok
    ? "Banned."
    : answer.status === 400 ? (kind === "device" ? "A device ID looks like 3f2a91c7-bbbb-4bbb-8bbb-bbbbbbbbbbbb." : "Enter the account’s email.") : "That didn't work. Try again in a moment.";
  if (answer.ok) event.target.reset();
  void loadBans(said);
});

// ---- Features: switches the table service reads. The app picks up a change the next time it asks for its config.

const FEATURES = {
  iphoneWebHost: {
    title: "iPhone: open tables from the browser",
    about: "On: anyone on an iPhone can sign in and open a table in Safari or Chrome, without installing LOOCHKA. "
      + "Off: they are asked to install it first, like everyone else in a browser. "
      + "Tables already open stay open, and joining a table always works.",
  },
};

/** `said` is what the last change did, shown over the fresh list. */
async function loadFeatures(said = "") {
  const turn = ++latest;
  const message = $("features-message");
  let result;
  try {
    result = await get("/api/flags");
  } catch {
    result = null;
  }
  if (turn !== latest) return;
  if (!result) {
    $("feature-rows").replaceChildren();
    message.textContent = "Couldn't load the features. Refresh the page to try again.";
    return;
  }
  message.textContent = result.actions ? said : "Switches are locked: set TABLE_URL and MODERATION_TOKEN on the admin service.";
  $("feature-rows").replaceChildren(...result.flags.map((flag) => {
    const feature = FEATURES[flag.name] ?? { title: flag.name, about: "" };
    const row = element("li");
    const copy = element("div");
    const title = element("h2", feature.title);
    title.id = `feature-${flag.name}`;
    copy.append(title, element("p", feature.about));
    if (flag.updatedAt) copy.append(element("p", `Turned ${flag.on ? "on" : "off"} ${timeFormat.format(new Date(flag.updatedAt))}${flag.updatedBy ? ` by ${flag.updatedBy}` : ""}`, "hint"));
    const button = element("button", flag.on ? "On" : "Off", "switch");
    button.type = "button";
    button.setAttribute("role", "switch");
    button.setAttribute("aria-checked", String(flag.on));
    button.setAttribute("aria-labelledby", title.id);
    button.disabled = !result.actions;
    button.addEventListener("click", async () => {
      if (!confirm(`Turn ${flag.on ? "off" : "on"} “${feature.title}”? This is live for players.`)) return;
      button.disabled = true;
      const answer = await post("/api/flags", { name: flag.name, on: !flag.on }).catch(() => ({ ok: false }));
      void loadFeatures(answer.ok ? "Saved." : "That didn't work. Try again in a moment.");
    });
    row.append(copy, button);
    return row;
  }));
}

/** One entry per section: its address, its list, and the page that shows one item, if it has one. */
const SECTIONS = [
  {
    home: "/", item: /^\/reports\/([^/]+)$/, title: "Reports", itemTitle: "Report",
    list: $("reports"), page: $("report"), heading: $("report-title"), loadItem: loadReport,
    load: createList($("reports"), { path: "/api/reports", items: "reports", one: "report", row: reportRow }),
  },
  {
    home: "/support", item: /^\/support\/([^/]+)$/, title: "Support", itemTitle: "Message",
    list: $("support"), page: $("support-message"), heading: $("support-title"), loadItem: loadMessage,
    load: createList($("support"), { path: "/api/support", items: "messages", one: "message", row: messageRow }),
  },
  { home: "/bans", title: "Bans", list: $("bans"), load: () => loadBans() },
  { home: "/features", title: "Features", list: $("features"), load: () => loadFeatures() },
];

/** Shows what the address says: a section's list, or one item of it. */
function show() {
  const path = location.pathname;
  const current = SECTIONS.find((section) => section.home === path || section.item?.test(path)) ?? SECTIONS[0];
  const id = current.item?.exec(path)?.[1];
  for (const section of SECTIONS) {
    section.list.hidden = section !== current || Boolean(id);
    if (section.page) section.page.hidden = section !== current || !id;
  }
  for (const link of document.querySelectorAll(".nav-link")) {
    if (link.getAttribute("href") === current.home) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = `${id ? current.itemTitle : current.title} · LOOCHKA admin`;
  if (id) void current.loadItem(decodeURIComponent(id));
  else void current.load();
  return id ? current.heading : null;
}

/** Moves inside the page, so the list keeps its filters for the way back. */
function open(address) {
  history.pushState(null, "", address);
  const heading = show();
  scrollTo(0, 0);
  heading?.focus();
}
addEventListener("popstate", () => show());
document.addEventListener("click", (event) => {
  const link = event.target.closest('a[data-view], a[href^="/reports/"], a[href^="/support/"]');
  if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  open(link.href);
});

get("/api/me").then((me) => { $("who").textContent = me.name; $("who").title = me.name; }, () => {});
show();
