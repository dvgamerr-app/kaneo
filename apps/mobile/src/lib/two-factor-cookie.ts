// Pulls the pending two-factor cookie out of a sign-in response. The app sends
// requests without cookie storage, so it carries this cookie by hand.
export function twoFactorCookie(setCookie: string | null): string | null {
  const match = setCookie?.match(/([^\s;,=]*two_factor[^\s;,=]*)=([^;,\s]+)/);
  return match ? `${match[1]}=${match[2]}` : null;
}
