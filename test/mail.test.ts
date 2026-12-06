import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeMimeWords, handleEmail, type IncomingMail } from "../src/worker/lib/mail";

function mail(subject: string | null, forwardFails = false) {
  const m = {
    from: "someone@example.com",
    to: "contact@pokebaton.com",
    headers: new Headers(subject === null ? {} : { subject }),
    rawSize: 100,
    forwarded: [] as string[],
    rejected: null as string | null,
    async forward(to: string) {
      if (forwardFails) throw new Error("not verified");
      m.forwarded.push(to);
    },
    setReject(r: string) {
      m.rejected = r;
    },
  };
  return m satisfies IncomingMail;
}

function stubFetch() {
  const sent: any[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response("ok");
  });
  return sent;
}

afterEach(() => vi.unstubAllGlobals());

describe("お問い合わせメール", () => {
  it("転送先に送り、Discord に差出人と件名を知らせる（メンションは鳴らさない）", async () => {
    const sent = stubFetch();
    const m = mail(`=?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode("削除のお願い")))}?=\t\`@everyone\``);
    await handleEmail(m, { EMAIL_FORWARD_TO: "box@example.com", NOTIFY_WEBHOOK_URL: "https://hook.example/x" });
    expect(m.forwarded).toEqual(["box@example.com"]);
    expect(m.rejected).toBeNull();
    expect(sent).toHaveLength(1);
    expect(sent[0].content).toContain("差出人：someone@example.com");
    expect(sent[0].content).toContain("件名：削除のお願い @everyone");
    expect(sent[0].allowed_mentions).toEqual({ parse: [] });
  });

  it("Webhook がなくても転送はする", async () => {
    const sent = stubFetch();
    const m = mail(null);
    await handleEmail(m, { EMAIL_FORWARD_TO: "box@example.com" });
    expect(m.forwarded).toEqual(["box@example.com"]);
    expect(sent).toHaveLength(0);
  });

  it("転送先が未設定なら受け取りを断り、知らせる", async () => {
    const sent = stubFetch();
    const m = mail("hi");
    await handleEmail(m, { NOTIFY_WEBHOOK_URL: "https://hook.example/x" });
    expect(m.rejected).not.toBeNull();
    expect(sent[0].content).toContain("EMAIL_FORWARD_TO");
  });

  it("転送に失敗したら断って、知らせる", async () => {
    const sent = stubFetch();
    const m = mail("hi", true);
    await handleEmail(m, { EMAIL_FORWARD_TO: "box@example.com", NOTIFY_WEBHOOK_URL: "https://hook.example/x" });
    expect(m.rejected).not.toBeNull();
    expect(sent[0].content).toContain("転送に失敗");
  });

  it("日本語の件名（B・Q 符号化）を読める文字に戻す", () => {
    expect(decodeMimeWords("=?UTF-8?B?44GC44GE?= =?UTF-8?B?44GG?=")).toBe("あいう");
    expect(decodeMimeWords("Re: =?utf-8?Q?=E3=81=82_x?=")).toBe("Re: あ x");
    expect(decodeMimeWords("=?iso-2022-jp?B?GyRCJCIbKEI=?=")).toBe("あ");
    expect(decodeMimeWords("plain =?bad?B?***?=")).toBe("plain =?bad?B?***?=");
  });
});
