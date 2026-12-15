const PROBLEMS = {
  expired: "That sign-in took too long or was interrupted. Try again.",
  google: "Google couldn't confirm your account. Try again.",
  refused: "This Google account doesn't have access. Choose another one.",
};

const problem = new URLSearchParams(location.search).get("problem");
if (problem && Object.hasOwn(PROBLEMS, problem)) {
  const box = document.getElementById("problem");
  box.textContent = PROBLEMS[problem];
  box.hidden = false;
}
if (location.search) history.replaceState(null, "", "/");
