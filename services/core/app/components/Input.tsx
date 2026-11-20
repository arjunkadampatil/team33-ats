import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

interface BaseInputProps {
  id?: string;
  label: string;
  error?: string;
  multiline?: boolean;
  rows?: number;
}

type InputProps = BaseInputProps &
  (
    | ({ multiline?: false } & InputHTMLAttributes<HTMLInputElement>)
    | ({ multiline: true } & TextareaHTMLAttributes<HTMLTextAreaElement>)
  );

export function Input({ id, label, error, className, multiline, rows, ...rest }: InputProps) {
  const inputId = id || `input-${Math.random().toString(36).substring(2, 9)}`;
  const inputClass = `input${error ? " input-error" : ""}${className ? ` ${className}` : ""}`;

  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      {multiline ? (
        <textarea
          id={inputId}
          className={inputClass}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          rows={rows}
          {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)}
        />
      ) : (
        <input
          id={inputId}
          className={inputClass}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...(rest as InputHTMLAttributes<HTMLInputElement>)}
        />
      )}
      {error ? (
        <span id={`${inputId}-error`} className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
