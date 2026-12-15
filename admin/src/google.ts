import { z } from "zod";

/** Where the admin is sent to sign in, and who they turn out to be when they come back. */
export type IdentityProvider = {
  signInUrl(state: string): string;
  /** The verified email behind this one-time code, or null when Google does not vouch for it. */
  emailFor(code: string): Promise<string | null>;
};

const claims = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(),
  exp: z.number(),
  email: z.email(),
  email_verified: z.literal(true),
});

/**
 * The token comes straight from Google over TLS in answer to our client secret, so its signature
 * needs no second check. Who it was made for, and that it is still good, do.
 */
export function readIdToken(token: string, clientId: string, now = Date.now()) {
  try {
    const payload = claims.parse(JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")));
    if (payload.aud !== clientId || payload.exp * 1000 <= now) return null;
    return payload.email.toLowerCase();
  } catch {
    return null;
  }
}

export function google(options: { clientId: string; clientSecret: string; redirectUri: string }): IdentityProvider {
  const { clientId, clientSecret, redirectUri } = options;
  return {
    signInUrl(state) {
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email",
        state,
        prompt: "select_account",
      }).toString();
      return url.toString();
    },
    async emailFor(code) {
      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
        signal: AbortSignal.timeout(8000),
      });
      const body = (await response.json()) as { id_token?: string };
      if (!response.ok || !body.id_token) return null;
      return readIdToken(body.id_token, clientId);
    },
  };
}
