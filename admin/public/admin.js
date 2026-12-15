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
  $("others").replaceChildren(...others.map(row));
  const more = reported.reports - 1 - others.length;
  $("others-message").textContent = !others.length ? "No other reports about this player." : more > 0 ? `${numberFormat.format(more)} older ones are not shown.` : "";
  $("others-message").hidden = !$("others-message").textContent;
  $("report-body").hidden = false;
}

/** Shows what the address says: the list, or one report. */
function show() {
  const id = /^\/reports\/([^/]+)$/.exec(location.pathname)?.[1];
  $("list").hidden = Boolean(id);
  $("report").hidden = !id;
  document.title = `${id ? "Report" : "Reports"} · LOOCHKA admin`;
  if (id) return loadReport(decodeURIComponent(id));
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
