import { Link } from 'react-router-dom';

export function PageHeader({ eyebrow, title, description, action, badge }) {
  return <header className="sw-page-header">
    <div className="min-w-0">{eyebrow && <p className="sw-eyebrow">{eyebrow}</p>}
      <div className="flex flex-wrap items-center gap-3"><h1>{title}</h1>{badge && <span className="sw-count">{badge}</span>}</div>
      {description && <p className="sw-description">{description}</p>}
    </div>{action && <div className="sw-header-actions">{action}</div>}
  </header>;
}

export function SectionHeader({ title, description, action }) {
  return <div className="sw-section-header"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>;
}

export function ActionCard({ icon: Icon, title, description, to, action, children, tone = '' }) {
  return <article className={`sw-action-card ${tone}`}>
    <div className="sw-icon"><Icon size={22} aria-hidden="true" /></div>
    <h2>{title}</h2><p>{description}</p>
    <div className="mt-auto flex flex-wrap items-center gap-3 pt-6"><Link className="sw-button sw-button-secondary" to={to}>{action}</Link>{children}</div>
  </article>;
}
