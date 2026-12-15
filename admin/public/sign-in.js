const $ = (id) => document.getElementById(id);
const PROBLEMS = {
  expired: "That sign-in took too long or was interrupted. Try again.",
  google: "Google couldn't confirm your account. Try again.",
  refused: "This Google account doesn't have access. Choose another one.",
  wrong: "Wrong username or password.",
  locked: "Too many tries. Wait 15 minutes and try again.",
  none: "Sign-in isn't set up on this server yet.",
  offline: "Couldn't reach the server. Try again.",
};

function say(problem) {
  const known = problem && Object.hasOwn(PROBLEMS, problem);
  $("problem").textContent = known ? PROBLEMS[problem] : "";
  $("problem").hidden = !known;
}

say(new URLSearchParams(location.search).get("problem"));
if (location.search) history.replaceState(null, "", "/");

const form = $("password-form");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  say("");
  try {
    const { username, password } = Object.fromEntries(new FormData(form));
    const response = await fetch("/auth/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (response.ok) {
      // The same address now answers with the page that was asked for.
      location.reload();
      return;
    }
    say((await response.json()).problem ?? "offline");
    form.elements.password.value = "";
    form.elements.password.focus();
  } catch {
    say("offline");
  }
  button.disabled = false;
});

fetch("/auth/ways").then((response) => response.json()).then((ways) => {
  $("google").hidden = !ways.google;
  form.hidden = !ways.password;
  $("or").hidden = !(ways.google && ways.password);
  if (!ways.google && !ways.password) say("none");
}).catch(() => say("offline"));
