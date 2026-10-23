-- Candidate tags: short labels a recruiter attaches to a candidate.
CREATE TABLE candidate_tags (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  company_id   uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  tag          varchar(30) NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_candidate_tag UNIQUE (candidate_id, tag)
);

CREATE INDEX idx_candidate_tags_candidate_id ON candidate_tags(candidate_id);
CREATE INDEX idx_candidate_tags_company_id ON candidate_tags(company_id);
