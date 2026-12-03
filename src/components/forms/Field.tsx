import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

interface Base { label: string; error?: string; hint?: ReactNode }

export const TextField = forwardRef<HTMLInputElement, Base & InputHTMLAttributes<HTMLInputElement>>(
  ({ label, error, hint, id, ...rest }, ref) => {
    const fid = id ?? rest.name;
    return (
      <label className="field" htmlFor={fid}>
        <span className="field__label">{label}</span>
        <input id={fid} ref={ref} aria-invalid={!!error} aria-describedby={error ? `${fid}-err` : undefined} {...rest} />
        {hint && !error && <span className="field__hint">{hint}</span>}
        {error && <span id={`${fid}-err`} className="field__error">{error}</span>}
      </label>
    );
  });

export const TextArea = forwardRef<HTMLTextAreaElement, Base & TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ label, error, hint, id, ...rest }, ref) => {
    const fid = id ?? rest.name;
    return (
      <label className="field" htmlFor={fid}>
        <span className="field__label">{label}</span>
        <textarea id={fid} ref={ref} aria-invalid={!!error} {...rest} />
        {hint && !error && <span className="field__hint">{hint}</span>}
        {error && <span className="field__error">{error}</span>}
      </label>
    );
  });

export const SelectField = forwardRef<HTMLSelectElement, Base & SelectHTMLAttributes<HTMLSelectElement>>(
  ({ label, error, id, children, ...rest }, ref) => {
    const fid = id ?? rest.name;
    return (
      <label className="field" htmlFor={fid}>
        <span className="field__label">{label}</span>
        <select id={fid} ref={ref} aria-invalid={!!error} {...rest}>{children}</select>
        {error && <span className="field__error">{error}</span>}
      </label>
    );
  });

export const Checkbox = forwardRef<HTMLInputElement, { label: string } & InputHTMLAttributes<HTMLInputElement>>(
  ({ label, ...rest }, ref) => (
    <label className="check"><input type="checkbox" ref={ref} {...rest} /> <span>{label}</span></label>
  ));
