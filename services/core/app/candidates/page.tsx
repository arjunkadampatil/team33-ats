"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getToken } from "../lib/api.ts";
import { Button } from "../components/Button.tsx";
import { Card } from "../components/Card.tsx";
import { Input } from "../components/Input.tsx";
import { EmptyState, ErrorState, Loading } from "../components/States.tsx";

interface Candidate {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 300;

export default function CandidatesPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const search = query.trim();

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    setReady(true);
  }, [router]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    // Search waits until typing stops; paging through the list loads at once.
    const timer = setTimeout(
      () => {
        const path = search
          ? `/api/candidates/search?q=${encodeURIComponent(search)}`
          : `/api/candidates?limit=${PAGE_SIZE}&offset=${offset}`;
        apiFetch<Candidate[]>(path)
          .then((rows) => {
            if (!cancelled) setCandidates(rows);
          })
          .catch((err: unknown) => {
            if (!cancelled) setError(err instanceof Error ? err.message : "Could not load candidates");
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
      },
      search ? SEARCH_DELAY_MS : 0,
    );

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ready, search, offset]);

  function onQueryChange(value: string) {
    setQuery(value);
    setOffset(0);
  }

  if (!ready) return <Loading />;

  return (
    <div className="container">
      <h1>Candidates</h1>
      <Input
        id="candidate-search"
        label="Search candidates"
        type="search"
        placeholder="Name, email or resume"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
      />

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : candidates.length === 0 ? (
        <EmptyState message="No candidates found" />
      ) : (
        <ul className="list">
          {candidates.map((candidate) => (
            <li key={candidate.id}>
              <Card>
                <h3>{candidate.name}</h3>
                <p className="muted">{candidate.email}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {search ? (
        <p className="muted">Search shows up to 50 matches.</p>
      ) : (
        <nav className="pager" aria-label="Pages">
          <Button
            variant="secondary"
            disabled={offset === 0 || loading}
            onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={candidates.length < PAGE_SIZE || loading}
            onClick={() => setOffset(offset + PAGE_SIZE)}
          >
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}
