import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import type { PropsWithChildren } from "react";

/**
 * Chrome offers to install the page once, often before the app's script runs, so the offer is caught here and kept for
 * src/pwa/install.ts. Holding it back also stops Chrome's own banner: the app asks when it makes sense to.
 */
const KEEP_INSTALL_OFFER = `
window.addEventListener("beforeinstallprompt", function (event) {
  event.preventDefault();
  window.loochkaInstallOffer = event;
  window.dispatchEvent(new Event("loochka-install-offer"));
});
if ("serviceWorker" in navigator && location.pathname.indexOf("/play") === 0) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/play/sw.js").catch(function () {});
  });
}`;

/** The HTML around every page of the browser build. It runs only while that build is made, never in the app. */
export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <title>LOOCHKA</title>
        <link rel="manifest" href="/play/manifest.webmanifest" />
        <link rel="apple-touch-icon" sizes="180x180" href="/play/icons/apple-touch-icon.png" />
        <meta name="theme-color" content="#090b16" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="LOOCHKA" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <ScrollViewStyleReset />
        {/* Dark from the first paint, so opening the installed app does not flash white. */}
        <style dangerouslySetInnerHTML={{ __html: "html,body{background-color:#090b16}" }} />
        <script dangerouslySetInnerHTML={{ __html: KEEP_INSTALL_OFFER }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
