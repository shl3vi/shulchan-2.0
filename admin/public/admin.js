const $ = (id) => document.getElementById(id);
const filters = $("filters");
const rows = $("rows");
const heads = [...document.querySelectorAll("th[data-sort]")];
const REASONS = { name: "Name", camera: "Camera", microphone: "Microphone" };
const timeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const numberFormat = new Intl.NumberFormat("en");

const FIRST = { sort: "time", dir: "desc", page: 1 };
let view = { ...FIRST };
let latest = 0;

/** The edge of a day on this computer's clock: its start, or the start of the next one. */
function dayEdge(value, days) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + days).toISOString();
}

function query() {
  const form = new FormData(filters);
  const params = new URLSearchParams({ sort: view.sort, dir: view.dir, page: String(view.page) });
  const search = form.get("search").trim();
  if (search) params.set("search", search);
  if (form.get("reason")) params.set("reason", form.get("reason"));
  if (form.get("from")) params.set("from", dayEdge(form.get("from"), 0));
  if (form.get("to")) params.set("to", dayEdge(form.get("to"), 1));
  return params;
}

/** A change. The answer's body is returned with its status, so the page can say what happened. */
async function post(path, body) {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  if (response.status === 401) location.reload();
  const answer = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, body: answer };
}

async function get(path) {
  const response = await fetch(path);
  // The session ran out: the server answers the same address with the sign-in page.
  if (response.status === 401) location.reload();
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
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

/** Names repeat and change, so the start of the device ID shows when it is the same person. */
function person(name, key) {
  // The name keeps its own direction, and a Hebrew or Arabic one still starts where the others do.
  const label = element("div", undefined, "name");
  label.append(element("bdi", name));
  const id = element("span", key.slice(0, 8), "id");
  id.title = `Device ID ${key}`;
  return cell(label, id);
}

function row(report) {
  const line = element("tr");
  const link = element("a");
  link.href = `/reports/${encodeURIComponent(report.id)}`;
  link.append(timeOf(report));
  const note = element("div", report.note ?? "", "preview");
  note.dir = "auto";
  line.append(
    cell(link),
    person(report.reportedName, report.reportedKey),
    cell(reasonOf(report)),
    cell(note),
    person(report.reporterName, report.reporterKey),
    cell(element("span", report.tableId, "id")),
  );
  // The whole row opens the report. The link is what the keyboard and "open in new tab" use.
  line.addEventListener("click", (event) => {
    if (event.target.closest("a") || String(getSelection())) return;
    open(link.href);
  });
  return line;
}

function timeOf(report) {
  const time = element("time", timeFormat.format(new Date(report.createdAt)));
  time.dateTime = report.createdAt;
  return time;
}

function reasonOf(report) {
  return element("span", REASONS[report.reason] ?? report.reason, "tag");
}

function say(text) {
  $("message").textContent = text;
  $("message").hidden = !text;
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
    const result = await get(`/api/reports?${query()}`);
    if (turn !== latest) return;
    view.page = result.page;
    rows.replaceChildren(...result.reports.map(row));
    say(result.total ? "" : filtered() ? "No reports match these filters." : "No reports yet.");
    $("count").textContent = result.total === 1 ? "1 report" : `${numberFormat.format(result.total)} reports`;
    $("page").textContent = `Page ${result.page} of ${result.pages}`;
    $("previous").disabled = result.page <= 1;
    $("next").disabled = result.page >= result.pages;
  } catch {
    if (turn !== latest) return;
    rows.replaceChildren();
    $("count").textContent = "";
    $("page").textContent = "";
    $("previous").disabled = true;
    $("next").disabled = true;
    say("Couldn't load the reports. Refresh the page to try again.");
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
$("previous").addEventListener("click", () => { view.page -= 1; void load(); });
$("next").addEventListener("click", () => { view.page += 1; void load(); });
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
  $("others").replaceChildren(...others.map(row));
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

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

$("act-remove").addEventListener("click", () => {
  const { report } = acting;
  void act(`Remove ${report.reportedName} from table ${report.tableId}? The table gets a new password.`,
    `/api/tables/${encodeURIComponent(report.tableId)}/remove`, { deviceId: report.reportedKey },
    (body) => `Removed from ${plural(body.removed ?? 0, "seat", "seats")}.`);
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
    (body) => `Banned. Removed from ${plural(body.seats ?? 0, "seat", "seats")}.`);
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
    (body) => `Banned. ${plural(body.tables ?? 0, "table", "tables")} closed.`);
});

// ---- Bans

const KINDS = { device: "Device", account: "Account" };

async function loadBans() {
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
  $("ban-result").textContent = result.actions ? "" : "Actions are off: set TABLE_URL and MODERATION_TOKEN on the admin service.";
  $("bans-count").textContent = result.bans.length === 1 ? "1 ban" : `${numberFormat.format(result.bans.length)} bans`;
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
      $("ban-result").textContent = answer.ok ? "The ban is lifted." : "That didn't work. Try again in a moment.";
      void loadBans();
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
  $("ban-result").textContent = answer.ok
    ? "Banned."
    : answer.status === 400 ? (kind === "device" ? "A device ID looks like 3f2a91c7-bbbb-4bbb-8bbb-bbbbbbbbbbbb." : "Enter the account’s email.") : "That didn't work. Try again in a moment.";
  if (answer.ok) event.target.reset();
  void loadBans();
});

/** Shows what the address says: the list, one report, or the bans. */
function show() {
  const id = /^\/reports\/([^/]+)$/.exec(location.pathname)?.[1];
  const bans = location.pathname === "/bans";
  $("list").hidden = Boolean(id) || bans;
  $("report").hidden = !id;
  $("bans").hidden = !bans;
  for (const link of document.querySelectorAll(".nav-link")) {
    const here = new URL(link.href).pathname === (bans ? "/bans" : "/");
    if (here) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = `${id ? "Report" : bans ? "Bans" : "Reports"} · LOOCHKA admin`;
  if (id) return loadReport(decodeURIComponent(id));
  if (bans) return loadBans();
  return load();
}

/** Moves inside the page, so the list keeps its filters for the way back. */
function open(address) {
  history.pushState(null, "", address);
  void show();
  scrollTo(0, 0);
  if (!$("report").hidden) $("report-title").focus();
}
addEventListener("popstate", () => void show());
document.addEventListener("click", (event) => {
  const link = event.target.closest('a[data-view], a[href^="/reports/"]');
  if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  open(link.href);
});

get("/api/me").then((me) => { $("who").textContent = me.name; $("who").title = me.name; }, () => {});
void show();
