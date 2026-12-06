// お問い合わせメールの受け取り（Cloudflare Email Routing の「Send to a Worker」）。
// 転送先（EMAIL_FORWARD_TO）に送り、届いたことを運営者の Discord / Slack にも知らせる
import { sendWebhook } from "./notify";

/** 受け取ったメールのうち、ここで使うところだけ（テストで差し替えられるように） */
export interface IncomingMail {
  from: string;
  to: string;
  headers: Headers;
  rawSize: number;
  forward(rcptTo: string): Promise<unknown>;
  setReject(reason: string): void;
}

export interface MailEnv {
  EMAIL_FORWARD_TO?: string;
  NOTIFY_WEBHOOK_URL?: string;
}

/** 件名などの「=?UTF-8?B?…?=」形式（日本語の件名はたいていこれ）を読める文字に戻す。読めないものはそのまま */
export function decodeMimeWords(s: string) {
  return s
    .replace(/\?=\s+=\?/g, "?==?") // 続いている符号化の間の空白は詰める
    .replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (all, charset: string, enc: string, text: string) => {
      try {
        let bytes: Uint8Array;
        if (enc.toUpperCase() === "B") {
          bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
        } else {
          const q = text.replace(/_/g, " ");
          const out: number[] = [];
          for (let i = 0; i < q.length; i++) {
            if (q[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(q.slice(i + 1, i + 3))) {
              out.push(parseInt(q.slice(i + 1, i + 3), 16));
              i += 2;
            } else out.push(q.charCodeAt(i));
          }
          bytes = Uint8Array.from(out);
        }
        return new TextDecoder(charset.toLowerCase()).decode(bytes);
      } catch {
        return all;
      }
    });
}

/** 通知に載せる文を短く・1行にする（件名は送り主が自由に書けるので、改行やコードの記号は消す） */
function oneLine(s: string, max: number) {
  const t = s.replace(/[\r\n\t`]+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

export async function handleEmail(message: IncomingMail, env: MailEnv) {
  const to = (env.EMAIL_FORWARD_TO ?? "").trim();
  const webhook = (env.NOTIFY_WEBHOOK_URL ?? "").trim();
  const subject = oneLine(decodeMimeWords(message.headers.get("subject") ?? ""), 120) || "（件名なし）";
  const from = oneLine(message.from, 120);

  if (!to) {
    // 転送先がないまま受け取ると、メールが誰にも届かずに消える。送り主にエラーを返して気づけるようにする
    message.setReject("This address is not available right now.");
    await sendWebhook(
      webhook,
      `⚠️ お問い合わせメールを受け取れませんでした（転送先の EMAIL_FORWARD_TO が未設定）\n差出人：${from}\n件名：${subject}`,
    );
    return;
  }

  let forwarded = true;
  try {
    await message.forward(to);
  } catch (e) {
    forwarded = false;
    console.error("お問い合わせメールの転送に失敗しました", e);
  }
  await sendWebhook(
    webhook,
    forwarded
      ? `📩 お問い合わせメールが届きました（Gmail に転送済み）\n差出人：${from}\n件名：${subject}`
      : `⚠️ お問い合わせメールの転送に失敗しました。Cloudflare の Email Routing で転送先が確認済みか見てください\n差出人：${from}\n件名：${subject}`,
  );
  if (!forwarded) message.setReject("Temporary failure, please try again later.");
}
