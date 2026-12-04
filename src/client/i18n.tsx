import { Fragment, type ReactNode } from "react";
import { rich, type MessageKey, type Vars } from "../shared/i18n";

export { t } from "../shared/i18n";
export type { MessageKey } from "../shared/i18n";

/** 文の途中にリンクなどを入れる文言。例：<Rich k="about.lead" tags={{ link: (s) => <Link to="/x">{s}</Link> }} /> */
export function Rich({ k, tags = {}, vars }: { k: MessageKey; tags?: Record<string, (text: string) => ReactNode>; vars?: Vars }) {
  return (
    <>
      {rich<ReactNode>(k, tags, vars).map((part, i) => (
        <Fragment key={i}>{part}</Fragment>
      ))}
    </>
  );
}
