// Jobs have no location, type or team columns. The demo descriptions carry
// them as "Label: value" lines, so the careers pages read them from there.
export interface JobMeta {
  location?: string;
  type?: string;
  level?: string;
  team?: string;
}

const META_KEYS: Record<string, keyof JobMeta> = {
  location: "location",
  "employment type": "type",
  "job type": "type",
  type: "type",
  "experience level": "level",
  level: "level",
  team: "team",
  department: "team",
};

const LINE = /^\s*([A-Za-z ]{2,24}):\s*(.+?)\s*$/;

// No description names a team, so the team falls back to a guess from the
// title. The careers filter labels it "Team" either way.
function teamFromTitle(title: string): string | undefined {
  if (/data|machine learning|\bml\b|\bai\b|analyst|scientist/i.test(title)) return "Data & AI";
  if (/design|ux|ui\b/i.test(title)) return "Design";
  if (/product manager|program manager/i.test(title)) return "Product";
  if (/engineer|developer|devops|sre|qa/i.test(title)) return "Engineering";
  if (/sales|account|marketing/i.test(title)) return "Go-to-market";
  return undefined;
}

export function parseJobMeta(description: string, title = ""): JobMeta {
  const meta: JobMeta = {};
  for (const line of description.split(/\r?\n/)) {
    const match = LINE.exec(line);
    if (!match) continue;
    const key = META_KEYS[match[1].trim().toLowerCase()];
    if (key && !meta[key]) meta[key] = match[2];
  }
  meta.team ??= teamFromTitle(title);
  return meta;
}

export type DescriptionBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: string[] };

// Splits a plain-text description into headings, paragraphs and bullet lists.
// The meta lines are dropped because the page shows them separately.
export function parseDescription(description: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join(" ") });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ kind: "list", items: list });
    list = [];
  };

  for (const raw of description.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^<!--.*-->$/.test(line)) {
      flushParagraph();
      flushList();
      continue;
    }
    const meta = LINE.exec(line);
    if (meta && META_KEYS[meta[1].trim().toLowerCase()]) continue;

    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      flushParagraph();
      list.push(bullet[1]);
      continue;
    }
    const heading = /^#{1,4}\s+(.*)$/.exec(line) ?? (/^[A-Z][^.!?]{1,60}:$/.test(line) ? [line, line.slice(0, -1)] : null);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ kind: "heading", text: heading[1] });
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();
  return blocks;
}

export function summarize(description: string, max = 220): string {
  const first = parseDescription(description).find((block) => block.kind === "paragraph");
  const text = first && first.kind === "paragraph" ? first.text : description.replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
