import Link from "next/link";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";

type Block =
  | { kind: "h1" | "h2" | "h3"; text: string }
  | { kind: "p"; lines: string[] }
  | { kind: "ul"; items: string[] };

function parse(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "p", lines: paragraph });
    if (list.length) blocks.push({ kind: "ul", items: list });
    paragraph = [];
    list = [];
  };
  for (const raw of markdown.split("\n")) {
    const line = raw.trimEnd();
    const heading = /^(#{1,3}) (.*)$/.exec(line);
    if (heading) {
      flush();
      const kind = (["h1", "h2", "h3"] as const)[heading[1].length - 1];
      blocks.push({ kind, text: heading[2] });
    } else if (line.startsWith("- ")) {
      if (paragraph.length) flush();
      list.push(line.slice(2));
    } else if (line.trim() === "") {
      flush();
    } else {
      if (list.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|[\w.+-]+@[\w-]+\.[\w.-]*\w|https?:\/\/[^\s)]+[^\s).,])/g);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={index} className="font-medium text-foreground">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code key={index} className="rounded bg-muted px-1 py-0.5 text-sm">
              {part.slice(1, -1)}
            </code>
          );
        }
        if (/^[\w.+-]+@[\w-]+\.[\w.-]*\w$/.test(part)) {
          return (
            <a key={index} href={`mailto:${part}`} className="underline underline-offset-2">
              {part}
            </a>
          );
        }
        if (/^https?:\/\//.test(part)) {
          return (
            <a key={index} href={part} className="underline underline-offset-2">
              {part.replace(/^https:\/\//, "")}
            </a>
          );
        }
        return part;
      })}
    </>
  );
}

export function LegalDocument({ markdown }: { markdown: string }) {
  const blocks = parse(markdown);
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <Link href="/signup" className="text-sm font-medium underline underline-offset-2">
          Start free
        </Link>
      </header>
      <main className="pb-16">
        <article className="rounded-3xl bg-card p-6 ring-1 ring-foreground/10 sm:p-10">
          {blocks.map((block, index) => {
            switch (block.kind) {
              case "h1":
                return (
                  <h1 key={index} className="font-display text-4xl font-medium tracking-tight sm:text-5xl">
                    {block.text}
                  </h1>
                );
              case "h2":
                return (
                  <h2 key={index} className="mt-8 font-display text-2xl font-medium">
                    {block.text}
                  </h2>
                );
              case "h3":
                return (
                  <h3 key={index} className="mt-6 font-medium">
                    {block.text}
                  </h3>
                );
              case "ul":
                return (
                  <ul key={index} className="mt-3 flex list-disc flex-col gap-2 pl-5 leading-7 text-muted-foreground">
                    {block.items.map((item, i) => (
                      <li key={i}>
                        <Inline text={item} />
                      </li>
                    ))}
                  </ul>
                );
              case "p":
                return (
                  <p key={index} className="mt-3 leading-7 text-muted-foreground">
                    {block.lines.map((line, i) => (
                      <span key={i}>
                        {i > 0 ? <br /> : null}
                        <Inline text={line} />
                      </span>
                    ))}
                  </p>
                );
            }
          })}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
