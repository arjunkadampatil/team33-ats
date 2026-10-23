import { pool } from "./db.js";

// Every helper filters by company_id, so a caller can never read or change
// another company's tags.

// Postgres error code for "invalid input syntax for type uuid".
const INVALID_TEXT_REPRESENTATION = "22P02";

export async function addTag(
  companyId: string,
  candidateId: string,
  tag: string,
): Promise<boolean> {
  // The candidate must belong to companyId, otherwise nothing is inserted.
  // ON CONFLICT turns "tag already there" into zero rows, not an error.
  const result = await pool.query(
    `INSERT INTO candidate_tags (candidate_id, company_id, tag)
     SELECT id, company_id, $3::text
       FROM candidates
      WHERE id = $2 AND company_id = $1
     ON CONFLICT (candidate_id, tag) DO NOTHING`,
    [companyId, candidateId, tag],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function listTags(companyId: string, candidateId: string): Promise<string[]> {
  const result = await pool.query<{ tag: string }>(
    `SELECT tag
       FROM candidate_tags
      WHERE company_id = $1 AND candidate_id = $2
      ORDER BY created_at, id`,
    [companyId, candidateId],
  );
  return result.rows.map((row) => row.tag);
}

export async function removeTag(
  companyId: string,
  candidateId: string,
  tag: string,
): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM candidate_tags
      WHERE company_id = $1 AND candidate_id = $2 AND tag = $3`,
    [companyId, candidateId, tag],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function candidateBelongsToCompany(
  companyId: string,
  candidateId: string,
): Promise<boolean> {
  try {
    const result = await pool.query(
      "SELECT 1 FROM candidates WHERE id = $2 AND company_id = $1",
      [companyId, candidateId],
    );
    return (result.rowCount ?? 0) > 0;
  } catch (err) {
    // A malformed UUID is "not found", not a crash. Real database failures still throw.
    if ((err as { code?: string }).code === INVALID_TEXT_REPRESENTATION) {
      return false;
    }
    throw err;
  }
}
