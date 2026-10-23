import { describe, it, expect } from "vitest";
import { queryDb } from "./helpers.js";

describe("candidate_tags schema", () => {
  it("has the candidate_tags table", () => {
    expect(
      queryDb("SELECT to_regclass('public.candidate_tags') IS NOT NULL")
    ).toBe("t");
  });

  it("has the required columns", () => {
    const count = queryDb(`
      SELECT count(*)
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'candidate_tags'
        AND column_name IN ('id', 'candidate_id', 'company_id', 'tag', 'created_at')
    `);
    expect(count).toBe("5");
  });

  it("limits tags to 30 characters", () => {
    const tagType = queryDb(`
      SELECT data_type || ':' || character_maximum_length::text
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'candidate_tags'
        AND column_name = 'tag'
    `);
    expect(tagType).toBe("character varying:30");
  });

  it("prevents duplicate candidate-tag pairs with a unique constraint", () => {
    const count = queryDb(`
      SELECT count(*)
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'candidate_tags'
        AND c.contype = 'u'
        AND pg_get_constraintdef(c.oid) = 'UNIQUE (candidate_id, tag)'
    `);
    expect(count).toBe("1");
  });

  it("references candidates and companies with cascading foreign keys", () => {
    const count = queryDb(`
      SELECT count(*)
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'candidate_tags'
        AND c.contype = 'f'
        AND pg_get_constraintdef(c.oid) IN (
          'FOREIGN KEY (candidate_id) REFERENCES candidates(id) ON DELETE CASCADE',
          'FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE'
        )
    `);
    expect(count).toBe("2");
  });
});
