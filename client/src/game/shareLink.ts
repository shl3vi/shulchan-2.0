/**
 * The share link is https://loochka.com/join?game=ABC123#password=123456. On an iPhone with the app, iOS hands that
 * address straight to the app. The router does not read what comes after the "#", so the password is moved into the
 * query, as the shulchan://join link the web page builds already has it. Anything else is left as it came.
 */
export function shareLinkPath(url: string) {
  const link = /^https:\/\/[^/?#]+\/join\/?(?:\?([^#]*))?(?:#(.*))?$/i.exec(url);
  if (!link) return url;
  const query = new URLSearchParams(link[1] ?? "");
  const password = new URLSearchParams(link[2] ?? "").get("password");
  if (password) query.set("password", password);
  const text = query.toString();
  return text ? `/join?${text}` : "/join";
}
