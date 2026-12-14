/* eslint-disable react-refresh/only-export-components */
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { commerce } from "@/services/ecommerce";
import "./commerce.css";
import { commerceMessage } from "@/lib/commerceErrors";
export function useCommerceCopy() {
  const { t, lang, direction, setLang } = useTranslation();
  return { t: (key) => t(`commerce.${key}`), lang, direction, setLang };
}
export function useRemote(path) {
  const [state, setState] = useState({
    path: null,
    data: null,
    error: "",
    loading: true,
  });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    if (!path) return undefined;
    commerce(path)
      .then((data) => {
        if (active) setState({ path, data, error: "", loading: false });
      })
      .catch((error) => {
        if (active)
          setState({ path, data: null, error: message(error), loading: false });
      });
    return () => {
      active = false;
    };
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return {
    ...(state.path === path
      ? state
      : { data: null, error: "", loading: Boolean(path) }),
    reload,
  };
}
export const message = commerceMessage;
const locale = () =>
  localStorage.getItem("lang") === "ar" ? "ar-DZ" : "fr-DZ";
export const formatDate = (value, dateOnly = false) =>
  new Intl.DateTimeFormat(locale(), {
    timeZone: "Africa/Algiers",
    dateStyle: "short",
    ...(dateOnly ? {} : { timeStyle: "short" }),
  }).format(new Date(value));
export const toLocalDateTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export const money = (value) =>
  new Intl.NumberFormat(locale(), {
    style: "currency",
    currency: "DZD",
  }).format(value || 0);
export function Field({ label, children }) {
  return (
    <label className="ec-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function ErrorBox({ error }) {
  return error ? (
    <p role="alert" className="ec-error">
      {error}
    </p>
  ) : null;
}
export function Pager({ page, count, limit = 20, onChange }) {
  const { t } = useCommerceCopy();
  return (
    <nav className="ec-toolbar" aria-label={t("page")}>
      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t("previous")}
      </button>
      <span>
        {page} / {Math.max(1, Math.ceil(count / limit))} · {count}
      </span>
      <button
        disabled={page * limit >= count}
        onClick={() => onChange(page + 1)}
      >
        {t("next")}
      </button>
    </nav>
  );
}
export function Frame({ title, children, actions }) {
  return (
    <section className="commerce">
      <header className="ec-heading">
        <h1>{title}</h1>
        <div className="ec-toolbar">{actions}</div>
      </header>
      {children}
    </section>
  );
}
export function Summary({ quote }) {
  const { t } = useCommerceCopy();
  if (!quote) return null;
  const f = quote.financials;
  return (
    <dl className="ec-summary">
      {["subtotal", "discount", "shippingFee", "total"].map((key) => (
        <div key={key}>
          <dt>{t(key === "shippingFee" ? "shipping" : key)}</dt>
          <dd>{money(f[key])}</dd>
        </div>
      ))}
    </dl>
  );
}
