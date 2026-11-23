import { cloneElement, isValidElement, useId } from "react";
export function Field({ label, error, children }) {
  const id = useId();
  const control =
    error && isValidElement(children)
      ? cloneElement(children, { "aria-invalid": true, "aria-describedby": id })
      : children;
  return (
    <div className="min-w-0 space-y-1 text-sm">
      <label className="block font-medium text-slate-800">
        {label}
        {control}
      </label>
      {error && (
        <p id={id} role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
export function Input(props) {
  return (
    <input
      {...props}
      className={`mt-1 min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 disabled:bg-slate-100 ${props.className || ""}`}
    />
  );
}
export function Select(props) {
  return (
    <select
      {...props}
      className={`mt-1 min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 ${props.className || ""}`}
    />
  );
}
export function Textarea(props) {
  return (
    <textarea
      {...props}
      className="mt-1 min-h-20 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-600"
    />
  );
}
export function Check({ label, ...props }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input
        type="checkbox"
        {...props}
        className="size-4 accent-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
      />
      {label}
    </label>
  );
}
export function Action({ primary, danger, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`min-h-11 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50 ${primary ? "border-blue-700 bg-blue-700 text-white hover:bg-blue-800" : danger ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50" : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"} ${props.className || ""}`}
    />
  );
}
export function Section({ title, id, children, collapsible = false }) {
  const body = <div className="space-y-4 p-4">{children}</div>;
  return collapsible ? (
    <details id={id} className="rounded-lg border border-slate-200 bg-white">
      <summary className="min-h-12 cursor-pointer px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-blue-600">
        {title}
      </summary>
      {body}
    </details>
  ) : (
    <section id={id} className="rounded-lg border border-slate-200 bg-white">
      <h2 className="border-b border-slate-200 px-4 py-3 font-semibold">
        {title}
      </h2>
      {body}
    </section>
  );
}
