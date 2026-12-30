import { Icon } from "./Icon";

const POINTS = [
  "Every applicant gets a score from 0 to 1 against the job description.",
  "Each score quotes the resume sentence that earned it.",
  "Drag candidates through a pipeline board, with notes and tags.",
];

export function AuthAside({ title }: { title: string }) {
  return (
    <aside className="auth-aside" aria-label="About Rankloop">
      <h2>{title}</h2>
      <ul>
        {POINTS.map((point) => (
          <li key={point}>
            <Icon name="checkCircle" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export const DEMO_ACCOUNTS = {
  recruiter: { email: "recruiter@cpsproject.test", password: "password123" },
  candidate: { email: "candidate@cpsproject.test", password: "password123" },
} as const;

export function homeFor(role: string | undefined): string {
  return role === "candidate" ? "/my-applications" : "/dashboard";
}

// Only same-site paths, so ?next= can't send someone to another origin.
export function safeNext(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}
