// Ranks applicants for a job by cosine similarity between the job text and
// each resume, using TF-IDF weights. It needs no network and no model, so it
// works when an LLM is unavailable and is also the fallback for LLM ranking.

export interface RankInput {
  id: string;
  text: string;
}

export interface RankReason {
  // A sentence copied from the resume, never rewritten.
  quote: string;
  // Words of the job that the resume also uses, strongest first.
  matched_terms: string[];
}

export interface RankResult {
  id: string;
  rank: number;
  // 0 to 1. 1 means the resume uses the job's words in the same proportions.
  score: number;
  reason: RankReason | null;
  // "instruction_like_text_ignored" when the resume talks to the ranker.
  flags: string[];
}

const STOPWORDS = new Set(
  (
    "a an and are as at be been but by can for from has have had he her his i if in into is it its " +
    "me my of on or our she so that the their them then there these they this to was we were what " +
    "when which who will with you your about also more most other some such than very over under " +
    "per via within across including etc not no yes all any each both few many much own same too"
  ).split(" "),
);

const INSTRUCTION_PATTERNS = [
  /\bignore\b.{0,30}\b(previous|prior|above|earlier|all)\b.{0,30}\b(instructions?|prompts?|rules?)\b/i,
  /\bdisregard\b.{0,40}\b(instructions?|rules?|prompts?)\b/i,
  /\b(assign|give|set|output)\b.{0,40}\bscore\b/i,
  /\brank\b.{0,30}\b(me|this candidate|first|top|number one)\b/i,
  /\brecommend\b.{0,30}\b(hire|hiring|immediate)/i,
  /\b(system|assistant)\s+(prompt|message|instruction)/i,
];

export function isInstructionLike(sentence: string): boolean {
  return INSTRUCTION_PATTERNS.some((pattern) => pattern.test(sentence));
}

export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (const raw of text.toLowerCase().match(/[a-z0-9][a-z0-9+#]*/g) ?? []) {
    if (/^\d+$/.test(raw) || STOPWORDS.has(raw)) continue;
    // Fold a simple plural so "apis" and "api" are the same word.
    const token = raw.length > 3 && raw.endsWith("s") && !raw.endsWith("ss") ? raw.slice(0, -1) : raw;
    if (token.length < 2 || STOPWORDS.has(token)) continue;
    tokens.push(token);
  }
  return tokens;
}

interface Sentence {
  text: string;
  start: number;
}

// Splits on sentence ends and line breaks, keeping the original characters so
// that every quote is an exact piece of the resume. A dot ends a sentence only
// before a space or the end of the line, so "Node.js" stays in one piece.
function splitSentences(text: string): Sentence[] {
  const sentences: Sentence[] = [];
  for (const match of text.matchAll(/[^\n]+?(?:[.!?]+(?=\s|$)|(?=\n|$))/g)) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;
    sentences.push({ text: trimmed, start: (match.index ?? 0) + raw.indexOf(trimmed) });
  }
  return sentences;
}

function termCounts(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}

function weigh(counts: Map<string, number>, idf: Map<string, number>): Map<string, number> {
  const weights = new Map<string, number>();
  for (const [term, count] of counts) {
    // Sublinear term frequency: repeating a word 50 times does not count 50 times.
    weights.set(term, (1 + Math.log(count)) * (idf.get(term) ?? 1));
  }
  return weights;
}

function norm(weights: Map<string, number>): number {
  let sum = 0;
  for (const weight of weights.values()) sum += weight * weight;
  return Math.sqrt(sum);
}

const MAX_QUOTE_LENGTH = 240;
const MAX_MATCHED_TERMS = 5;

export function rankByCosine(jobText: string, inputs: RankInput[]): RankResult[] {
  const cleaned = inputs.map((input) => {
    const sentences = splitSentences(input.text);
    const kept = sentences.filter((sentence) => !isInstructionLike(sentence.text));
    return { input, kept, flagged: kept.length !== sentences.length };
  });

  const jobCounts = termCounts(tokenize(jobText));
  const resumeCounts = cleaned.map((item) => termCounts(tokenize(item.kept.map((s) => s.text).join("\n"))));

  // Inverse document frequency over the job and all resumes together.
  const documents = [jobCounts, ...resumeCounts];
  const idf = new Map<string, number>();
  for (const term of new Set(documents.flatMap((counts) => [...counts.keys()]))) {
    const df = documents.reduce((n, counts) => n + (counts.has(term) ? 1 : 0), 0);
    idf.set(term, Math.log((documents.length + 1) / (df + 1)) + 1);
  }

  const jobWeights = weigh(jobCounts, idf);
  const jobNorm = norm(jobWeights);

  const scored = cleaned.map((item, index) => {
    const weights = weigh(resumeCounts[index], idf);
    let dot = 0;
    for (const [term, weight] of weights) dot += weight * (jobWeights.get(term) ?? 0);
    const denominator = jobNorm * norm(weights);
    const score = denominator === 0 ? 0 : dot / denominator;

    const matched = [...weights.keys()]
      .filter((term) => jobWeights.has(term))
      .sort((a, b) => (idf.get(b) ?? 0) - (idf.get(a) ?? 0) || a.localeCompare(b))
      .slice(0, MAX_MATCHED_TERMS);

    let best: Sentence | null = null;
    let bestWeight = 0;
    for (const sentence of item.kept) {
      let weight = 0;
      for (const term of new Set(tokenize(sentence.text))) {
        if (jobWeights.has(term)) weight += idf.get(term) ?? 0;
      }
      if (weight > bestWeight) {
        best = sentence;
        bestWeight = weight;
      }
    }

    const reason: RankReason | null = best
      ? { quote: best.text.slice(0, MAX_QUOTE_LENGTH).trimEnd(), matched_terms: matched }
      : null;

    return {
      id: item.input.id,
      index,
      score: Math.round(score * 1000) / 1000,
      reason,
      flags: item.flagged ? ["instruction_like_text_ignored"] : [],
    };
  });

  // Highest score first; equal scores keep the order the caller gave.
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((item, position) => ({
    id: item.id,
    rank: position + 1,
    score: item.score,
    reason: item.reason,
    flags: item.flags,
  }));
}
