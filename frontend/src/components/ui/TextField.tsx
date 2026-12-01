import type { InputHTMLAttributes, ReactNode } from "react";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: ReactNode;
}

export function TextField({ label, hint, className = "", id, ...props }: TextFieldProps) {
  return (
    <label className="block text-sm font-medium text-ink" htmlFor={id}>
      {label}
      <input
        id={id}
        className={`mt-1 w-full rounded-lg border border-line bg-card px-3 py-2 text-sm font-normal text-ink outline-none focus:border-primary ${className}`}
        {...props}
      />
      {hint ? <span className="mt-1 block text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}
