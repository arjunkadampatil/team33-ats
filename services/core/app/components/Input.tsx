import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";

interface BaseInputProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  multiline?: boolean;
  rows?: number;
  icon?: IconName;
  hideLabel?: boolean;
}

type InputProps = BaseInputProps &
  (
    | ({ multiline?: false } & InputHTMLAttributes<HTMLInputElement>)
    | ({ multiline: true } & TextareaHTMLAttributes<HTMLTextAreaElement>)
  );

function describedBy(id: string, error?: string, hint?: string): string | undefined {
  const ids = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

export function Input({ id, label, error, hint, className, multiline, rows, icon, hideLabel, ...rest }: InputProps) {
  const inputClass = `${multiline ? "textarea" : "input"}${error ? " input-error" : ""}${className ? ` ${className}` : ""}`;
  const aria = {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy(id, error, hint),
  };

  const control = multiline ? (
    <textarea
      id={id}
      className={inputClass}
      rows={rows}
      {...aria}
      {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)}
    />
  ) : (
    <input id={id} className={inputClass} {...aria} {...(rest as InputHTMLAttributes<HTMLInputElement>)} />
  );

  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </label>
      {icon && !multiline ? (
        <div className="input-icon">
          <Icon name={icon} />
          {control}
        </div>
      ) : (
        control
      )}
      {hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={`${id}-error`} className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  hideLabel?: boolean;
  children: ReactNode;
}

export function Select({ id, label, hideLabel, className, children, ...rest }: SelectProps) {
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </label>
      <select id={id} className={`select${className ? ` ${className}` : ""}`} {...rest}>
        {children}
      </select>
    </div>
  );
}
