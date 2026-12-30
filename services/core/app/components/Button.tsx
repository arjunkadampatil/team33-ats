import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface CommonProps {
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  iconRight?: IconName;
  block?: boolean;
}

function classes({ variant = "primary", size = "md", block }: CommonProps, extra?: string): string {
  return ["btn", `btn-${variant}`, size !== "md" && `btn-${size}`, block && "btn-block", extra]
    .filter(Boolean)
    .join(" ");
}

function Content({ icon, iconRight, children }: { icon?: IconName; iconRight?: IconName; children?: ReactNode }) {
  return (
    <>
      {icon ? <Icon name={icon} /> : null}
      {children}
      {iconRight ? <Icon name={iconRight} /> : null}
    </>
  );
}

interface ButtonProps extends CommonProps, ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingLabel?: string;
}

export function Button({
  variant,
  size,
  icon,
  iconRight,
  block,
  loading = false,
  loadingLabel = "Please wait...",
  disabled,
  children,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={classes({ variant, size, block }, className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <>
          <span className="spinner" aria-hidden="true" />
          {loadingLabel}
        </>
      ) : (
        <Content icon={icon} iconRight={iconRight}>
          {children}
        </Content>
      )}
    </button>
  );
}

interface ButtonLinkProps extends CommonProps, AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
}

export function ButtonLink({ variant, size, icon, iconRight, block, children, className, ...rest }: ButtonLinkProps) {
  return (
    <a className={classes({ variant, size, block }, className)} {...rest}>
      <Content icon={icon} iconRight={iconRight}>
        {children}
      </Content>
    </a>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
}

export function IconButton({ icon, label, className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button type={type} className={`icon-btn${className ? ` ${className}` : ""}`} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
