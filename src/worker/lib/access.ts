// Cloudflare Access の JWT（Cf-Access-Jwt-Assertion）を検証してメールアドレスを取り出す。
// Access の前段保護に加えて、アプリ側でも ADMIN_EMAILS と照合する（多重防御）。

interface Jwk extends JsonWebKey {
  kid: string;
}
let certCache: { domain: string; keys: Jwk[]; fetchedAt: number } | null = null;

async function getKeys(teamDomain: string): Promise<Jwk[]> {
  if (certCache && certCache.domain === teamDomain && Date.now() - certCache.fetchedAt < 3600_000) return certCache.keys;
  const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error("Access certs の取得に失敗しました");
  const data = (await res.json()) as { keys: Jwk[] };
  certCache = { domain: teamDomain, keys: data.keys, fetchedAt: Date.now() };
  return data.keys;
}

function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function verifyAccessJwt(jwt: string, teamDomain: string, aud: string, nowSec = Date.now() / 1000): Promise<string | null> {
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0]))) as { kid?: string; alg?: string };
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1]))) as {
      aud?: string | string[];
      exp?: number;
      nbf?: number;
      iss?: string;
      email?: string;
    };
    if (header.alg !== "RS256") return null;
    const jwk = (await getKeys(teamDomain)).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      b64urlDecode(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
    if (!ok) return null;
    const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!auds.includes(aud)) return null;
    if (typeof payload.exp !== "number" || payload.exp < nowSec) return null;
    if (typeof payload.nbf === "number" && payload.nbf > nowSec + 60) return null;
    if (payload.iss && payload.iss !== `https://${teamDomain}`) return null;
    return payload.email?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}
