import Link from "next/link";
import { ButtonLink } from "../components/Button";
import { Icon, type IconName } from "../components/Icon";

const STEPS = [
  {
    title: "Score every applicant",
    body: "The job description and each resume become TF-IDF vectors. Their cosine similarity is a score from 0 to 1, computed locally with no model and no network.",
  },
  {
    title: "Re-rank with an LLM",
    body: "When a Groq key is set, an LLM reads the job and the resumes at temperature 0 and returns a score, matched skills and one sentence quoted from each resume.",
  },
  {
    title: "Check the evidence",
    body: "A quote is kept only if it appears character for character in the resume. If anything fails, the ranking falls back to cosine. Text that tries to instruct the ranker is ignored and flagged.",
  },
];

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  { icon: "layers", title: "Pipeline board", body: "Drag applicants from Applied to Hired. Every move is saved through the API and confirmed on screen." },
  { icon: "sparkles", title: "Ranked shortlist", body: "Top applicants for each job with a score bar, the quoted sentence and the skills that matched." },
  { icon: "users", title: "Candidate profiles", body: "Search, tag and open any candidate in a side panel with their resume and every application." },
  { icon: "trendingUp", title: "Hiring dashboard", body: "Open jobs, applicants, interviews and hires, plus applications over time and a stage funnel." },
  { icon: "upload", title: "Careers site", body: "Searchable job board with filters and a drag-and-drop PDF upload that checks size before sending." },
  { icon: "shield", title: "Tenant isolation", body: "Each company only ever sees its own jobs, candidates and notes. Every query is scoped by company." },
];

function ExampleRanking() {
  const rows = [
    { name: "Priya S.", score: 0.82, quote: "Built a React and TypeScript dashboard backed by a Node.js REST API and PostgreSQL.", terms: ["react", "typescript", "postgresql"] },
    { name: "Daniel O.", score: 0.64, quote: "Wrote Express.js services and integration tests with Vitest.", terms: ["express", "vitest"] },
  ];
  return (
    <div className="preview" aria-label="Example of a ranked shortlist">
      <div className="preview-bar">
        <i />
        <i />
        <i />
        <span>Junior Full Stack Developer · Top applicants (example)</span>
      </div>
      <div className="preview-body">
        {rows.map((row, i) => (
          <div className="ranked" key={row.name}>
            <span className="ranked-rank">{i + 1}</span>
            <div className="ranked-body">
              <div className="ranked-head">
                <strong>{row.name}</strong>
                <span className="badge badge-primary">LLM + verified quote</span>
              </div>
              <div className="score">
                <span className="score-track" aria-hidden="true">
                  <span className="score-fill" style={{ display: "block", width: `${row.score * 100}%` }} />
                </span>
                <strong>{row.score.toFixed(2)}</strong>
              </div>
              <blockquote className="quote">“{row.quote}”</blockquote>
              <div className="chip-list">
                {row.terms.map((term) => (
                  <span key={term} className="chip chip-match">
                    {term}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <span className="badge badge-primary">
              <Icon name="sparkles" /> Applicant tracking with receipts
            </span>
            <h1>
              Hire from the evidence, <span className="gradient">not the keyword count.</span>
            </h1>
            <p className="hero-lede">
              Rankloop ranks every applicant against the job and shows the exact resume sentence behind each score. Then
              your team moves people through a clean pipeline.
            </p>
            <div className="hero-actions">
              <ButtonLink href="/login?demo=recruiter" size="lg" icon="briefcase">
                Try as recruiter
              </ButtonLink>
              <ButtonLink href="/login?demo=candidate" size="lg" variant="secondary" icon="user">
                Try as candidate
              </ButtonLink>
            </div>
            <p className="hero-note">
              Both buttons fill a published demo account. Or <Link href="/careers">browse open roles</Link>.
            </p>
          </div>
          <ExampleRanking />
        </div>
      </section>

      <section className="section" id="how-it-works" aria-labelledby="how-title">
        <div className="section-head">
          <span className="eyebrow">How AI ranking works</span>
          <h2 id="how-title">A score you can check, with the sentence that earned it.</h2>
          <p>Two rankers, one rule: no score is shown with a quote that is not really in the resume.</p>
        </div>
        <ol className="steps list-reset">
          {STEPS.map((step, i) => (
            <li key={step.title} className="card step">
              <span className="step-num" aria-hidden="true">
                {i + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="evidence">
          <div className="stack">
            <h3>What the recruiter sees</h3>
            <p className="muted">
              Each applicant gets a score bar from 0 to 1, the quoted sentence from their own resume and the skills that
              matched as chips. The label says which ranker produced it, so a cosine fallback is never passed off as an
              LLM result.
            </p>
          </div>
          <figure className="card" style={{ margin: 0 }}>
            <blockquote className="quote">
              “Designed and deployed a PyTorch model serving pipeline that cut inference latency by 40%.”
            </blockquote>
            <figcaption className="xs subtle" style={{ marginTop: 8 }}>
              Example quote. In the app every quote is copied from the applicant&apos;s resume and verified.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="section" id="features" aria-labelledby="features-title" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <span className="eyebrow">Features</span>
          <h2 id="features-title">Everything a small hiring team needs.</h2>
        </div>
        <ul className="grid grid-3 list-reset">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="card feature">
              <span className="feature-icon">
                <Icon name={feature.icon} />
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="section" style={{ paddingTop: 0 }} aria-labelledby="cta-title">
        <div className="cta">
          <div>
            <h2 id="cta-title">See it with real demo data.</h2>
            <p>Five open roles, thirty-five candidates and a ranked shortlist for every job.</p>
          </div>
          <div className="row">
            <ButtonLink href="/login?demo=recruiter" variant="secondary">
              Try as recruiter
            </ButtonLink>
            <ButtonLink href="/careers" variant="ghost" iconRight="arrowRight">
              Browse jobs
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
