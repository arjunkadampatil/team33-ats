export function Loading({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="state" role="status">
      <div className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <div className="state">{message}</div>;
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="state state-error" role="alert">
      {message}
    </div>
  );
}
