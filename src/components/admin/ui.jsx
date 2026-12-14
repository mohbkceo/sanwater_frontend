/* eslint-disable react-refresh/only-export-components */
// Sanwater admin design system: one set of primitives for every admin page.
// Layout and tone come from admin.css (`sw-*` classes); components only add
// structure and accessibility so pages stay consistent without restyling.
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, Search, X, XCircle } from 'lucide-react';
import AdminDialog from '@/components/shared_uis/AdminDialog';
import { useTranslation } from '@/lib/i18n';

export function useOps() {
  const { t, lang, direction } = useTranslation();
  return { t: (key, vars) => t(`ops.${key}`, vars), raw: t, lang, direction };
}

const locale = (lang) => (lang === 'ar' ? 'ar-DZ' : lang === 'en' ? 'en-GB' : 'fr-DZ');
export function useFormat() {
  const { lang } = useTranslation();
  const l = locale(lang);
  return {
    money: (value) => (value == null || Number.isNaN(Number(value)) ? '—' : new Intl.NumberFormat(l, { style: 'currency', currency: 'DZD', maximumFractionDigits: 0 }).format(value)),
    number: (value, digits = 0) => (value == null ? '—' : new Intl.NumberFormat(l, { maximumFractionDigits: digits }).format(value)),
    percent: (value) => (value == null ? '—' : new Intl.NumberFormat(l, { style: 'percent', maximumFractionDigits: 1 }).format(value / 100)),
    date: (value, withTime = true) => (value ? new Intl.DateTimeFormat(l, { timeZone: 'Africa/Algiers', day: 'numeric', month: 'short', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric' }) }).format(new Date(value)) : '—'),
    relative: (value) => {
      if (!value) return '—';
      const minutes = Math.round((new Date(value) - Date.now()) / 60000);
      const rtf = new Intl.RelativeTimeFormat(l, { numeric: 'auto' });
      if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute');
      const hours = Math.round(minutes / 60);
      if (Math.abs(hours) < 24) return rtf.format(hours, 'hour');
      return rtf.format(Math.round(hours / 24), 'day');
    },
  };
}

/** Phone numbers, order references and tracking codes stay left-to-right in RTL. */
export function Ltr({ children, className = '' }) {
  return <bdi dir="ltr" className={`sw-ltr ${className}`}>{children}</bdi>;
}
export const displayPhone = (phone) => {
  const value = String(phone || '');
  const local = value.startsWith('+213') ? `0${value.slice(4)}` : value;
  return local.length === 10 ? local.replace(/(\d{4})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4') : local.length === 9 ? local.replace(/(\d{3})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4') : local;
};

export function Page({ title, titleMeta, subtitle, primaryAction, secondaryActions, children, width = 'default', className = '' }) {
  return (
    <section className={`sw-page sw-page-${width} ${className}`}>
      <header className="sw-page-head">
        <div className="sw-page-title">
          <div className="sw-page-title-row"><h1>{title}</h1>{titleMeta}</div>
          {subtitle && <p className="sw-page-subtitle">{subtitle}</p>}
        </div>
        {(primaryAction || secondaryActions) && <div className="sw-page-actions">{secondaryActions}{primaryAction}</div>}
      </header>
      {children}
    </section>
  );
}

export function Card({ title, actions, children, footer, flush = false, subdued = false, className = '', as: Tag = 'section', id }) {
  const headingId = useId();
  return (
    <Tag className={`sw-card ${subdued ? 'sw-card-subdued' : ''} ${className}`} aria-labelledby={title ? headingId : undefined} id={id}>
      {(title || actions) && <div className="sw-card-head">{title && <h2 id={headingId}>{title}</h2>}{actions && <div className="sw-card-actions">{actions}</div>}</div>}
      <div className={flush ? 'sw-card-flush' : 'sw-card-body'}>{children}</div>
      {footer && <div className="sw-card-foot">{footer}</div>}
    </Tag>
  );
}

export function Badge({ tone = 'neutral', children, dot = true, title }) {
  return <span className={`sw-badge sw-badge-${tone}`} title={title}>{dot && <span className="sw-badge-dot" aria-hidden="true" />}{children}</span>;
}

const bannerIcons = { info: Info, success: CheckCircle2, warning: AlertTriangle, critical: XCircle };
export function Banner({ tone = 'info', title, children, action, onDismiss }) {
  const { t } = useOps();
  const Icon = bannerIcons[tone] || Info;
  return (
    <div className={`sw-banner sw-banner-${tone}`} role={tone === 'critical' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <div className="min-w-0 flex-1">{title && <p className="sw-banner-title">{title}</p>}{children && <div className="sw-banner-body">{children}</div>}{action && <div className="mt-2">{action}</div>}</div>
      {onDismiss && <button type="button" className="sw-icon-btn" onClick={onDismiss} aria-label={t('dismiss')}><X size={16} aria-hidden="true" /></button>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="sw-empty">
      {Icon && <span className="sw-empty-icon"><Icon size={22} aria-hidden="true" /></span>}
      <p className="sw-empty-title">{title}</p>
      {description && <p className="sw-empty-text">{description}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 6, columns = 6 }) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row} className="sw-skeleton-row" aria-hidden="true">
      {Array.from({ length: columns }, (__, cell) => <td key={cell}><span className="sw-skeleton" style={{ width: `${45 + ((row * 7 + cell * 13) % 45)}%` }} /></td>)}
    </tr>
  ));
}

export function SearchField({ value, onChange, placeholder, label, autoFocus = false, onSubmit }) {
  return (
    <label className="sw-search">
      <Search size={16} aria-hidden="true" />
      <span className="sr-only">{label || placeholder}</span>
      <input type="search" value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') onSubmit?.(e.currentTarget.value); }} />
    </label>
  );
}

/** Shopify-style index tabs. `overflow` items live in a "More views" menu. */
export function IndexTabs({ items, value, onChange, overflow = [], label }) {
  const { t, lang } = useOps();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const activeOverflow = overflow.find((item) => item.key === value);
  const visible = activeOverflow ? [...items, activeOverflow] : items;
  const count = (n) => (n == null ? null : <span className="sw-tab-count">{new Intl.NumberFormat(lang).format(n)}</span>);
  return (
    <div className="sw-tabs" ref={root}>
      <div role="tablist" aria-label={label} className="sw-tabs-list">
        {visible.map((item) => (
          <button key={item.key} type="button" role="tab" aria-selected={item.key === value} className="sw-tab" onClick={() => onChange(item.key)}>
            {item.label}{count(item.count)}
          </button>
        ))}
        {overflow.length > 0 && (
          <div className="relative">
            <button type="button" className="sw-tab sw-tab-more" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>{t('moreViews')}<ChevronRight size={14} className="rotate-90" aria-hidden="true" /></button>
            {open && (
              <div className="sw-popover sw-popover-end" role="menu">
                {overflow.map((item) => (
                  <button key={item.key} type="button" role="menuitemradio" aria-checked={item.key === value} className="sw-menu-item" onClick={() => { onChange(item.key); setOpen(false); }}>
                    <span className="flex-1 text-start">{item.label}</span>{count(item.count)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function Pagination({ page, pageSize, total, onChange }) {
  const { t, lang } = useOps();
  const pages = Math.max(1, Math.ceil((total || 0) / pageSize));
  if (!total) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  const n = (value) => new Intl.NumberFormat(lang).format(value);
  return (
    <nav className="sw-pagination" aria-label={t('pagination')}>
      <span>{t('rangeOf', { from: n(first), to: n(last), total: n(total) })}</span>
      <div className="sw-btn-group">
        <button type="button" className="sw-btn sw-btn-icon" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('previousPage')}><ChevronLeft size={16} className="rtl:rotate-180" aria-hidden="true" /></button>
        <button type="button" className="sw-btn sw-btn-icon" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label={t('nextPage')}><ChevronRight size={16} className="rtl:rotate-180" aria-hidden="true" /></button>
      </div>
    </nav>
  );
}

export function DescriptionList({ items }) {
  return (
    <dl className="sw-dl">
      {items.filter(Boolean).filter(([, value]) => value != null && value !== '').map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

export function Field({ label, help, error, children, className = '' }) {
  return (
    <label className={`sw-form-field ${className}`}>
      <span className="sw-form-field-label">{label}</span>
      {children}
      {error ? <span className="sw-form-field-error">{error}</span> : help && <span className="sw-form-field-help">{help}</span>}
    </label>
  );
}

export function StatTile({ label, value, hint, to, tone, emphasis = false, onClick }) {
  const body = <><span className="sw-stat-label">{label}</span><span className="sw-stat-value">{value}</span>{hint && <span className="sw-stat-hint">{hint}</span>}</>;
  const className = `sw-stat ${emphasis ? 'sw-stat-emphasis' : ''} ${tone ? `sw-stat-${tone}` : ''}`;
  if (to) return <Link to={to} className={`${className} sw-stat-link`}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`${className} sw-stat-link`}>{body}</button>;
  return <div className={className}>{body}</div>;
}

/** Confirmation for destructive, irreversible or financially sensitive actions. */
export function ConfirmDialog({ title, children, confirmLabel, cancelLabel, tone = 'primary', busy = false, onConfirm, onClose, reason, reasonLabel, reasonRequired = false, extra }) {
  const { t } = useOps();
  const titleId = useId();
  const [text, setText] = useState(reason || '');
  const disabled = busy || (reasonRequired && !text.trim());
  return (
    <AdminDialog labelledBy={titleId} onClose={busy ? () => {} : onClose} className="sw-admin sw-dialog" focusFirstField>
      <form method="dialog" onSubmit={(e) => { e.preventDefault(); if (!disabled) onConfirm(text.trim()); }}>
        <div className="sw-dialog-head"><h2 id={titleId}>{title}</h2><button type="button" className="sw-icon-btn" onClick={onClose} aria-label={t('close')} disabled={busy}><X size={18} aria-hidden="true" /></button></div>
        <div className="sw-dialog-body">
          {children}
          {extra}
          {reasonLabel && (
            <Field label={reasonLabel}>
              <textarea className="sw-input" rows={3} value={text} maxLength={1000} required={reasonRequired} autoFocus onChange={(e) => setText(e.target.value)} />
            </Field>
          )}
        </div>
        <div className="sw-dialog-foot">
          <button type="button" className="sw-btn" onClick={onClose} disabled={busy}>{cancelLabel || t('cancel')}</button>
          <button type="submit" className={`sw-btn ${tone === 'critical' ? 'sw-btn-critical' : 'sw-btn-primary'}`} disabled={disabled}>{busy ? t('working') : confirmLabel}</button>
        </div>
      </form>
    </AdminDialog>
  );
}

export function Dialog({ title, children, footer, onClose, size = 'md' }) {
  const { t } = useOps();
  const titleId = useId();
  return (
    <AdminDialog labelledBy={titleId} onClose={onClose} className={`sw-admin sw-dialog sw-dialog-${size}`} focusFirstField>
      <div className="sw-dialog-head"><h2 id={titleId}>{title}</h2><button type="button" className="sw-icon-btn" onClick={onClose} aria-label={t('close')}><X size={18} aria-hidden="true" /></button></div>
      <div className="sw-dialog-body">{children}</div>
      {footer && <div className="sw-dialog-foot">{footer}</div>}
    </AdminDialog>
  );
}

export function copyText(value, message) {
  const done = () => import('sonner').then(({ toast }) => toast.success(message));
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(value).then(done).catch(() => {});
}

export function downloadCsv(filename, rows) {
  const escapeCell = (value) => {
    const text = value == null ? '' : String(value);
    // Neutralise spreadsheet formulas in exported customer data.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const csv = `\uFEFF${rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
