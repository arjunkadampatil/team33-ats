"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiRequest } from "../../lib/api";
import { loadAll } from "../../lib/paging";
import { formatDate, plural } from "../../lib/format";
import { Avatar, StageBadge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Input } from "../../components/Input";
import { Dialog, useToast } from "../../components/Overlay";
import { EmptyState, ErrorState, InlineAlert, Loading, Skeleton } from "../../components/States";

interface Candidate {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

interface CandidateDetail extends Candidate {
  resume_text: string | null;
}

interface CandidateApplication {
  id: string;
  job_id: string;
  stage: string;
  created_at: string;
}

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 300;

let jobTitles: Promise<Map<string, string>> | null = null;
function loadJobTitles(): Promise<Map<string, string>> {
  jobTitles ??= loadAll<{ id: string; title: string }>("/api/jobs").then((jobs) => new Map(jobs.map((j) => [j.id, j.title])));
  jobTitles.catch(() => (jobTitles = null));
  return jobTitles;
}

async function fetchTags(id: string): Promise<string[]> {
  return (await apiRequest<{ tags: string[] }>(`/api/candidates/${id}/tags`)).tags;
}

function TagEditor({
  candidateId,
  tags,
  onChange,
}: {
  candidateId: string;
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const tag = value.trim();
    if (!tag) return;
    setBusy(true);
    setError("");
    try {
      const res = await apiRequest<{ tag: string }>(`/api/candidates/${candidateId}/tags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag }),
      });
      if (!tags.includes(res.tag)) onChange([...tags, res.tag]);
      setValue("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not add the tag");
    } finally {
      setBusy(false);
    }
  }

  async function remove(tag: string) {
    setError("");
    try {
      await apiRequest(`/api/candidates/${candidateId}/tags/${encodeURIComponent(tag)}`, { method: "DELETE" });
      onChange(tags.filter((t) => t !== tag));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not remove the tag");
    }
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      {tags.length ? (
        <ul className="chip-list list-reset" aria-label="Tags">
          {tags.map((tag) => (
            <li key={tag} className="chip">
              {tag}
              <button type="button" aria-label={`Remove tag ${tag}`} onClick={() => remove(tag)}>
                <Icon name="x" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small subtle">No tags yet.</p>
      )}
      <form className="row" style={{ gap: 8, flexWrap: "nowrap" }} onSubmit={add}>
        <div style={{ flex: 1 }}>
          <Input id="new-tag" label="Add a tag" hideLabel placeholder="Add a tag, e.g. strong-react" value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <Button type="submit" variant="secondary" icon="plus" loading={busy} loadingLabel="Adding">
          Add
        </Button>
      </form>
      {error ? <InlineAlert kind="error">{error}</InlineAlert> : null}
    </div>
  );
}

function CandidateDrawer({
  candidate,
  onClose,
  onTagsChange,
}: {
  candidate: Candidate | null;
  onClose: () => void;
  onTagsChange: (id: string, tags: string[]) => void;
}) {
  const [detail, setDetail] = useState<CandidateDetail | null>(null);
  const [apps, setApps] = useState<(CandidateApplication & { title: string })[] | null>(null);
  const [tags, setTags] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!candidate) return;
    let cancelled = false;
    setDetail(null);
    setApps(null);
    setTags(null);
    setError(null);
    Promise.all([
      apiRequest<CandidateDetail>(`/api/candidates/${candidate.id}`),
      loadAll<CandidateApplication>(`/api/applications?candidate_id=${candidate.id}`),
      loadJobTitles(),
      fetchTags(candidate.id),
    ])
      .then(([d, a, titles, t]) => {
        if (cancelled) return;
        setDetail(d);
        setApps(a.map((app) => ({ ...app, title: titles.get(app.job_id) ?? "Job" })));
        setTags(t);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load this candidate");
      });
    return () => {
      cancelled = true;
    };
  }, [candidate]);

  return (
    <Dialog variant="drawer" open={Boolean(candidate)} onClose={onClose} title={candidate?.name ?? "Candidate"} description={candidate?.email}>
      {error ? (
        <ErrorState message={error} />
      ) : !detail || !apps || !tags ? (
        <Loading label="Loading candidate..." rows={2} />
      ) : (
        <div className="stack" style={{ gap: 24 }}>
          <div className="profile-head">
            <Avatar name={detail.name} size="lg" />
            <dl className="dl">
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${detail.email}`}>{detail.email}</a>
              </dd>
              <dt>Added</dt>
              <dd>{formatDate(detail.created_at)}</dd>
            </dl>
          </div>

          <section className="stack" style={{ gap: 10 }} aria-labelledby="drawer-tags">
            <h3 id="drawer-tags">Tags</h3>
            <TagEditor
              candidateId={detail.id}
              tags={tags}
              onChange={(next) => {
                setTags(next);
                onTagsChange(detail.id, next);
              }}
            />
          </section>

          <section className="stack" style={{ gap: 10 }} aria-labelledby="drawer-apps">
            <h3 id="drawer-apps">Applications ({apps.length})</h3>
            {apps.length === 0 ? (
              <p className="small subtle">No applications.</p>
            ) : (
              <ul className="recent-list list-reset">
                {apps.map((app) => (
                  <li key={app.id}>
                    <div className="who">
                      <Link href={`/applications/${app.id}`}>{app.title}</Link>
                      <div className="xs subtle">Applied {formatDate(app.created_at)}</div>
                    </div>
                    <StageBadge stage={app.stage} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="stack" style={{ gap: 10 }} aria-labelledby="drawer-resume">
            <h3 id="drawer-resume">Resume</h3>
            {detail.resume_text ? (
              <pre className="resume" tabIndex={0} aria-label="Resume text">
                {detail.resume_text}
              </pre>
            ) : (
              <p className="small subtle">No resume text on file.</p>
            )}
          </section>
        </div>
      )}
    </Dialog>
  );
}

function CandidatesView() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const urlQuery = params.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [offset, setOffset] = useState(0);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [tags, setTags] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Candidate | null>(null);

  useEffect(() => {
    setQuery(urlQuery);
    setOffset(0);
  }, [urlQuery]);

  const search = query.trim();

  useEffect(() => {
    let cancelled = false;
    setCandidates(null);
    setError(null);

    // Search waits until typing stops; paging through the list loads at once.
    const timer = setTimeout(
      () => {
        const path = search
          ? `/api/candidates/search?q=${encodeURIComponent(search)}`
          : `/api/candidates?limit=${PAGE_SIZE + 1}&offset=${offset}`;
        apiRequest<Candidate[]>(path)
          .then((rows) => {
            if (cancelled) return;
            const more = !search && rows.length > PAGE_SIZE;
            const page = more ? rows.slice(0, PAGE_SIZE) : rows;
            setHasMore(more);
            setCandidates(page);
            void Promise.all(page.map(async (c) => [c.id, await fetchTags(c.id).catch(() => [])] as const)).then((pairs) => {
              if (!cancelled) setTags((prev) => ({ ...prev, ...Object.fromEntries(pairs) }));
            });
          })
          .catch((err: unknown) => {
            if (!cancelled) setError(err instanceof Error ? err.message : "Could not load candidates");
          });
      },
      search ? SEARCH_DELAY_MS : 0,
    );

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, offset]);

  function onQueryChange(value: string) {
    setQuery(value);
    setOffset(0);
    if (urlQuery) router.replace("/candidates");
  }

  const page = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Candidates</h1>
          <p className="muted">Everyone who has applied to your company. Click a name for the full profile.</p>
        </div>
      </div>

      <div style={{ maxWidth: 420, marginBottom: 16 }}>
        <Input
          id="candidate-search"
          label="Search candidates"
          hideLabel
          icon="search"
          type="search"
          placeholder="Search name, email or resume"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : candidates && candidates.length === 0 ? (
        <div className="card">
          <EmptyState
            illustration="search"
            title={search ? "No matches" : "No candidates yet"}
            message={search ? `Nobody matches "${search}".` : "Candidates appear here when they apply on your careers page."}
          />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Candidates</caption>
            <thead>
              <tr>
                <th scope="col">Candidate</th>
                <th scope="col">Tags</th>
                <th scope="col" className="hide-sm">Added</th>
              </tr>
            </thead>
            <tbody aria-busy={!candidates}>
              {!candidates
                ? Array.from({ length: 8 }, (_, i) => (
                    <tr key={i} aria-hidden="true">
                      <td>
                        <div className="cell-person">
                          <Skeleton width={32} height={32} style={{ borderRadius: "50%" }} />
                          <Skeleton width={160} height={14} />
                        </div>
                      </td>
                      <td>
                        <Skeleton width={90} height={14} />
                      </td>
                      <td className="hide-sm">
                        <Skeleton width={80} height={14} />
                      </td>
                    </tr>
                  ))
                : candidates.map((c) => (
                    <tr key={c.id} className="row-clickable" onClick={() => setSelected(c)}>
                      <td>
                        <div className="cell-person">
                          <Avatar name={c.name} />
                          <div style={{ minWidth: 0 }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelected(c);
                              }}
                            >
                              {c.name}
                            </button>
                            <div className="xs subtle">{c.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {tags[c.id] === undefined ? (
                          <Skeleton width={70} height={14} />
                        ) : tags[c.id].length ? (
                          <span className="chip-list">
                            {tags[c.id].slice(0, 3).map((t) => (
                              <span key={t} className="chip">
                                {t}
                              </span>
                            ))}
                            {tags[c.id].length > 3 ? <span className="xs subtle">+{tags[c.id].length - 3}</span> : null}
                          </span>
                        ) : (
                          <span className="subtle">—</span>
                        )}
                      </td>
                      <td className="subtle hide-sm" style={{ whiteSpace: "nowrap" }}>
                        {formatDate(c.created_at)}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {search ? (
        <p className="pager">
          {candidates ? `${plural(candidates.length, "match", "matches")}. Search shows up to 50.` : "\u00a0"}
        </p>
      ) : (
        <nav className="pager" aria-label="Candidate pages">
          <span>Page {page}</span>
          <div className="pager-buttons">
            <Button
              variant="secondary"
              size="sm"
              icon="arrowLeft"
              disabled={offset === 0 || !candidates}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconRight="arrowRight"
              disabled={!hasMore || !candidates}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </Button>
          </div>
        </nav>
      )}

      <CandidateDrawer
        candidate={selected}
        onClose={() => setSelected(null)}
        onTagsChange={(id, next) => {
          setTags((prev) => ({ ...prev, [id]: next }));
          toast("Tags updated");
        }}
      />
    </>
  );
}

export default function CandidatesPage() {
  return (
    <Suspense fallback={<Loading label="Loading candidates..." />}>
      <CandidatesView />
    </Suspense>
  );
}
