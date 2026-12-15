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
  const time = element("time", timeFormat.format(new Date(report.createdAt)));
  time.dateTime = report.createdAt;
  const reason = element("span", REASONS[report.reason] ?? report.reason, "tag");
  const table = element("span", report.tableId, "id");
  line.append(cell(time), person(report.reportedName, report.reportedKey), cell(reason), person(report.reporterName, report.reporterKey), cell(table));
  return line;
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

get("/api/me").then((me) => { $("email").textContent = me.email; $("email").title = me.email; }, () => {});
void load();
