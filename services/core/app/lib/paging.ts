import { apiRequest } from "./api";

const PAGE = 200;

// List endpoints return at most 200 rows per call, so walk the pages.
export async function loadAll<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  const joiner = path.includes("?") ? "&" : "?";
  for (let offset = 0; ; offset += PAGE) {
    const page = await apiRequest<T[]>(`${path}${joiner}limit=${PAGE}&offset=${offset}`);
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}
