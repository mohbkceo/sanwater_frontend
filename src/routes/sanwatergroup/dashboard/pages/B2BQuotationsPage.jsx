import useDebouncedValue from "@/hooks/useDebouncedValue";
import { PageHeader } from '@/components/dashboard/AdminUI';
import { useTranslation } from "@/lib/i18n";
import ConversionLink from "@/components/ecommerce/ConversionLink";
import { useMemo, useState } from "react";
import {
  Archive,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Handshake,
  Mail,
  MessageSquarePlus,
  Package,
  Phone,
  Search,
  Send,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  addLeadNote,
  assignLead,
  getLead,
  getLeadOptions,
  getLeads,
  updateLead,
  updateLeadStatus,
} from "@/services/leads/leadServices";
import {
  assignQuotation,
  getQuotation,
  getQuotations,
  updateQuotationStatus,
} from "@/services/quotations/quotationServices";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";
import { useSearchParams } from "react-router-dom";
import { getUsers } from "@/services/user/userServices";
import { useReport } from "@/components/dashboard/intelligence/useReport";
import { ErrorState } from "@/components/dashboard/intelligence/ui";
import AdminDialog from "@/components/shared_uis/AdminDialog";
import { toLocalDateTime } from "@/components/ecommerce/shared";

// Two genuinely separate backend schemas (see server/src/models/lead.model.js
// and quotation.model.js) — this page unifies the PRESENTATION only. Every
// action below calls the exact same service function the two legacy pages
// already called; nothing here talks to a new/merged endpoint.
const LEAD_STATUSES = ["new", "contacted", "qualified", "quote_sent", "won", "lost", "archived"];
const QUOTATION_STATUSES = ["submitted", "under_review", "quoted", "negotiation", "approved", "rejected", "closed"];

const STATUS_META = {
  lead: {
    new: { labelKey: "admin.leads.status_new", pill: "bg-blue-50 text-blue-700 border-blue-200" },
    contacted: { labelKey: "admin.leads.status_contacted", pill: "bg-cyan-50 text-cyan-700 border-cyan-200" },
    qualified: { labelKey: "admin.leads.status_qualified", pill: "bg-violet-50 text-violet-700 border-violet-200" },
    quote_sent: { labelKey: "admin.leads.status_quote_sent", pill: "bg-amber-50 text-amber-700 border-amber-200" },
    won: { labelKey: "admin.leads.status_won", pill: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    lost: { labelKey: "admin.leads.status_lost", pill: "bg-rose-50 text-rose-700 border-rose-200" },
    archived: { labelKey: "admin.leads.status_archived", pill: "bg-slate-100 text-slate-600 border-slate-200" },
  },
  quotation: {
    submitted: { labelKey: "admin.quotations.status_submitted", icon: Send, pill: "bg-blue-50 text-blue-700 border-blue-200" },
    under_review: { labelKey: "admin.quotations.status_under_review", icon: Clock3, pill: "bg-amber-50 text-amber-700 border-amber-200" },
    quoted: { labelKey: "admin.quotations.status_quoted", icon: FileText, pill: "bg-violet-50 text-violet-700 border-violet-200" },
    negotiation: { labelKey: "admin.quotations.status_negotiation", icon: Handshake, pill: "bg-cyan-50 text-cyan-700 border-cyan-200" },
    approved: { labelKey: "admin.quotations.status_approved", icon: CheckCircle2, pill: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    rejected: { labelKey: "admin.quotations.status_rejected", icon: XCircle, pill: "bg-rose-50 text-rose-700 border-rose-200" },
    closed: { labelKey: "admin.quotations.status_closed", icon: Archive, pill: "bg-slate-100 text-slate-600 border-slate-200" },
  },
};
const LOST_REASONS = {
  price: "admin.leads.loss_price",
  no_response: "admin.leads.loss_no_response",
  competitor: "admin.leads.loss_competitor",
  not_interested: "admin.leads.loss_not_interested",
  invalid_lead: "admin.leads.loss_invalid_lead",
  other: "admin.leads.loss_other",
};

const PAGE_SIZE = 25;
const control = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm";
const button = "min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold hover:bg-slate-100";

const money = (value, lang, currency = "DZD") =>
  value == null
    ? "—"
    : new Intl.NumberFormat(lang, { style: "currency", currency: /^[A-Z]{3}$/.test(currency) ? currency : "DZD", maximumFractionDigits: 0 }).format(Number(value || 0));
const dateTime = (value, lang) =>
  value ? new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
const dateOnly = (value, lang) => (value ? new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(new Date(value)) : "—");

// Normalize a Lead or Quotation document into one row shape the table and
// filters can treat uniformly, while keeping `raw` for the kind-specific
// detail panel (which still reads the real, un-reshaped record).
function toRecord(kind, raw) {
  if (kind === "lead") {
    return {
      _id: raw._id,
      _kind: "lead",
      clientName: raw.fullName,
      clientSub: raw.company || raw.phone,
      date: raw.createdAt,
      status: raw.status,
      assignedLabel: raw.assignedTo?.fullName || null,
      followUpAt: raw.nextFollowUpAt,
      value: raw.finalValue ?? raw.estimatedValue ?? null,
      raw,
    };
  }
  return {
    _id: raw._id,
    _kind: "quotation",
    clientName: raw.requester?.fullName,
    clientSub: raw.requester?.company || raw.requester?.phone,
    date: raw.createdAt,
    status: raw.status,
    assignedLabel: raw.assignedAdmin?.fullName || null,
    followUpAt: null,
    value: raw.pricing?.total ?? null,
    currency: raw.pricing?.currency || undefined,
    raw,
  };
}

async function quotationPage(start, { search, assignedTo, status, customerType }, signal) {
  const needle = search.toLowerCase();
  const rows = [];
  let page = start;
  while (page && rows.length < PAGE_SIZE) {
    const { data } = await getQuotations({ page, limit: PAGE_SIZE, status: status || undefined, customerType: customerType || undefined }, { signal });
    for (const raw of data?.quotations || []) {
      const assignee = raw.assignedAdmin?._id;
      if (assignedTo && (assignedTo === "unassigned" ? assignee : assignee !== assignedTo)) continue;
      const requester = raw.requester || {};
      if (needle && ![requester.fullName, requester.company, requester.phone, requester.email, ...(raw.items || []).map((item) => item.productName)]
        .some((value) => String(value ?? "").toLowerCase().includes(needle))) continue;
      rows.push(toRecord("quotation", raw));
    }
    page = page < (data?.totalPages || 0) ? page + 1 : 0;
  }
  return { rows, next: page };
}

function RecordResults({ query, leads, quotations, users, canManageLeads, canManageQuotations }) {
  const { lang, t } = useTranslation();
  const [selected, setSelected] = useState(null);
  const [batch, setBatch] = useState({ leadPage: leads ? 1 : 0, quotePage: quotations ? 1 : 0, prior: [] });
  const { leadPage, quotePage, prior } = batch;
  const report = useReport(async (signal) => {
    const [lead, quote] = await Promise.all([
      leadPage ? getLeads({ ...query, page: leadPage, limit: PAGE_SIZE }, { signal }).then(({ data }) => ({
        rows: (data?.leads || []).map((raw) => toRecord("lead", raw)),
        next: leadPage < (data?.totalPages || 0) ? leadPage + 1 : 0,
      })) : null,
      quotePage ? quotationPage(quotePage, query, signal) : null,
    ]);
    return { rows: [...(lead?.rows || []), ...(quote?.rows || [])], leadPage: lead?.next || 0, quotePage: quote?.next || 0 };
  }, `${leadPage}:${quotePage}`);
  const [overrides, setOverrides] = useState({});
  const records = useMemo(() => {
    const merged = new Map();
    for (const record of [...prior, ...(report.data?.rows || [])]) {
      const key = `${record._kind}:${record._id}`;
      const updated = overrides[key];
      if (updated && (query.status && updated.status !== query.status ||
          query.assignedTo && (query.assignedTo === "unassigned" ? updated.assignedLabel :
            (updated.raw.assignedTo?._id || updated.raw.assignedAdmin?._id) !== query.assignedTo))) continue;
      merged.set(key, updated || record);
    }
    return [...merged.values()].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [prior, report.data, overrides, query.status, query.assignedTo]);

  const details = useReport(async () => {
    const load = selected._kind === "lead" ? getLead : getQuotation;
    const { data } = await load(selected._id);
    return toRecord(selected._kind, data);
  }, selected ? `${selected._kind}:${selected._id}` : null);

  const headers = ["admin.b2b.client", "admin.b2b.type", "admin.common.date", "admin.common.status", "admin.leads.assigned", "admin.leads.follow_up", "admin.leads.value"];
  return <>
    {report.error && <ErrorState retry={report.retry} />}
    {records.length > 0 && <table role="table" className="block w-full text-start text-sm xl:table xl:table-fixed xl:rounded-lg xl:border xl:border-separate xl:border-spacing-0 xl:border-slate-200 xl:bg-white">
      <thead role="rowgroup" className="sr-only bg-slate-100 xl:not-sr-only xl:table-header-group"><tr role="row">
        {headers.map((key, index) => <th role="columnheader" scope="col" key={key} className={`px-3 py-2.5 text-start text-xs font-semibold text-slate-600 ${index === 0 ? "w-1/5" : ""}`}>{t(key)}</th>)}
      </tr></thead>
      <tbody role="rowgroup" className="grid gap-2 md:grid-cols-2 xl:table-row-group">
        {records.map((record) => <RecordRow key={`${record._kind}:${record._id}`} record={record} lang={lang} t={t} onClick={() => setSelected(record)} />)}
      </tbody>
    </table>}
    {report.loading && <p role="status" className="text-sm text-slate-600">{t("commerce.loading")}</p>}
    {!report.loading && !report.error && records.length === 0 && (
      <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">{t("admin.b2b.no_records_found")}</p>
    )}
    {Boolean(report.data?.leadPage || report.data?.quotePage) && !report.loading && (
      <button type="button" className={button} onClick={() => setBatch({
        leadPage: report.data.leadPage, quotePage: report.data.quotePage, prior: records,
      })}>{t("admin.b2b.load_more")}</button>
    )}
    {selected && <RecordDetails record={details.data?._id === selected._id && details.data?._kind === selected._kind ? details.data : selected}
      ready={details.data?._id === selected._id && details.data?._kind === selected._kind} error={details.error} retry={details.retry}
      users={users} canManage={selected._kind === "lead" ? canManageLeads : canManageQuotations}
      onClose={() => setSelected(null)} onChanged={async () => {
        const fresh = await details.retry();
        if (fresh) setOverrides((current) => ({ ...current, [`${fresh._kind}:${fresh._id}`]: fresh }));
      }} />}
  </>;
}

export default function B2BQuotationsPage() {
  const { t } = useTranslation();
  const { can } = usePermissions();
  const canViewLeads = can(PERMISSIONS.LEADS.VIEW);
  const canViewQuotations = can(PERMISSIONS.QUOTATIONS.VIEW);
  const canListUsers = can(PERMISSIONS.USERS.VIEW);
  const [params, setParams] = useSearchParams();
  const types = [
    ...(canViewLeads && canViewQuotations ? [["all", t("admin.b2b.view_all")]] : []),
    ...(canViewQuotations ? [["quotation", t("admin.nav.quotations")]] : []),
    ...(canViewLeads ? [["lead", t("admin.nav.leads")]] : []),
  ];
  const view = types.some(([kind]) => kind === params.get("type")) ? params.get("type") : types[0]?.[0];
  const searchText = params.get("search") || "";
  const search = useDebouncedValue(searchText.trim());

  const allowedStatuses = [
    ...(view !== "quotation" && canViewLeads ? LEAD_STATUSES : []),
    ...(view !== "lead" && canViewQuotations ? QUOTATION_STATUSES : []),
  ];
  const status = allowedStatuses.includes(params.get("status")) ? params.get("status") : "";
  const assignedTo = params.get("assignedTo") || "";
  const query = { search, status, assignedTo };
  for (const key of view === "lead" ? ["product", "source", "from", "to"] : view === "quotation" ? ["customerType"] : []) {
    const value = params.get(key);
    if (value) query[key] = value;
  }
  const options = useReport(async () => {
    if (canViewLeads) return (await getLeadOptions()).data;
    const result = await getUsers();
    return { users: Array.isArray(result.data) ? result.data : result.data?.users || [] };
  }, canViewLeads ? "lead-options" : canListUsers ? "user-options" : null);
  const users = options.data?.users || [];
  const advancedCount = Object.keys(query).filter((key) => !["search", "status"].includes(key) && query[key]).length;
  const update = (key, value, replace = false) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (key === "type") {
      for (const field of ["status", "product", "source", "from", "to", "customerType"]) next.delete(field);
    }
    if (value) next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace });

  return (
    <section className="space-y-5">
      <PageHeader eyebrow={t('design.administration')} title={t('admin.b2b.title')} description={t('design.b2bDescription')} />
      <div className="sw-filter-bar">
        <label className="min-w-[min(100%,15rem)] flex-1">
          <span className="mb-1 block text-xs font-semibold text-slate-600">{t("admin.common.search")}</span>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-3.5 size-4 text-slate-500" aria-hidden="true" />
            <input type="search" value={searchText} onChange={(event) => update("search", event.target.value, true)} placeholder={t("admin.b2b.search_placeholder")} className={`${control} ps-9`} />
          </div>
        </label>
        {types.length > 1 && <FilterSelect label={t("admin.b2b.type")} value={view} onChange={(value) => update("type", value)} options={types} />}
        <FilterSelect label={t("admin.common.status")} value={status} onChange={(value) => update("status", value)} options={[
          ["", t("admin.common.all_statuses")], ...allowedStatuses.map((value) => [
            value, t(STATUS_META[LEAD_STATUSES.includes(value) ? "lead" : "quotation"][value].labelKey),
          ]),
        ]} />
        {params.size > Number(Boolean(params.get("type"))) && <button type="button" onClick={() => setParams(view === "all" ? {} : { type: view })} className={button}>{t("admin.leads.clear_filters")}</button>}
      </div>
      <details className="rounded-lg border border-slate-200 bg-white px-3">
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold">{t("admin.b2b.more_filters")}{advancedCount > 0 && <span className="ms-1 text-blue-800">({advancedCount})</span>}</summary>
        <div className="flex flex-wrap gap-2 pb-3">
          <FilterSelect label={t("admin.leads.assigned")} value={assignedTo} onChange={(value) => update("assignedTo", value)} options={[
            ["", t("admin.leads.all_assignees")], ["unassigned", t("admin.leads.unassigned")], ...users.map((user) => [user._id, user.fullName]),
          ]} />
          {view === "lead" && <>
            <FilterSelect label={t("admin.leads.product")} value={query.product || ""} onChange={(value) => update("product", value)} options={[
              ["", t("admin.leads.all_products")], ...(options.data?.products || []).map((product) => [product._id, product.name || product.productId]),
            ]} />
            <FilterSelect label={t("commerce.source")} value={query.source || ""} onChange={(value) => update("source", value)} options={[
              ["", t("admin.leads.all_sources")], ...(options.data?.sources || []).map((source) => [source, source]),
            ]} />
            {["from", "to"].map((key) => <label key={key} className="text-xs font-semibold text-slate-600"><span className="mb-1 block">{t(`commerce.${key}`)}</span><input type="date" className={control} value={query[key] || ""} onChange={(event) => update(key, event.target.value)} /></label>)}
          </>}
          {view === "quotation" && <FilterSelect label={t("admin.quotations.customer_type")} value={query.customerType || ""} onChange={(value) => update("customerType", value)} options={[
            ["", t("admin.b2b.view_all")], ...Object.entries(CUSTOMER_TYPE_KEYS).map(([value, key]) => [value, t(key)]),
          ]} />}
        </div>
      </details>
      <RecordResults key={JSON.stringify([view, query, canViewLeads, canViewQuotations])} query={query} users={users}
        leads={canViewLeads && view !== "quotation" && (!status || LEAD_STATUSES.includes(status))}
        quotations={canViewQuotations && view !== "lead" && (!status || QUOTATION_STATUSES.includes(status))}
        canManageLeads={can(PERMISSIONS.LEADS.MANAGE)} canManageQuotations={can(PERMISSIONS.QUOTATIONS.MANAGE)} />
    </section>
  );
}

function FilterSelect({ label, options, value, onChange, disabled }) {
  return <label className="min-w-0 max-w-full text-xs font-semibold text-slate-600">
    <span className="mb-1 block">{label}</span>
    <select className={control} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  </label>;
}

function TypeBadge({ kind, t }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${kind === "lead" ? "border-cyan-200 bg-cyan-50 text-cyan-700" : "border-violet-200 bg-violet-50 text-violet-700"}`}>
      {kind === "lead" ? t("admin.nav.leads") : t("admin.nav.quotations")}
    </span>
  );
}

function StatusBadge({ kind, status, t }) {
  const meta = STATUS_META[kind][status];
  if (!meta) return <span>{status}</span>;
  return (
    <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${meta.pill}`}>{t(meta.labelKey)}</span>
  );
}

function RecordRow({ record, lang, t, onClick }) {
  const cell = "min-w-0 break-words px-3 py-1 xl:border-b xl:border-slate-100 xl:py-3";
  const columns = [
    ["admin.b2b.type", <TypeBadge kind={record._kind} t={t} />],
    ["admin.common.date", dateOnly(record.date, lang)],
    ["admin.common.status", <StatusBadge kind={record._kind} status={record.status} t={t} />],
    ["admin.leads.assigned", record.assignedLabel || t("admin.leads.unassigned")],
    ["admin.leads.follow_up", dateTime(record.followUpAt, lang)],
    ["admin.leads.value", money(record.value, lang, record.currency)],
  ];
  return (
    <tr role="row" className="grid grid-cols-2 gap-y-1 rounded-lg border border-slate-200 bg-white py-2 xl:table-row xl:border-0">
      <td role="cell" className={`${cell} col-span-2`}>
        <button type="button" onClick={onClick} className="min-h-11 w-full rounded text-start font-semibold text-blue-800 hover:underline">
          {record.clientName || "—"}
          {record.clientSub && <span className="block text-xs font-normal text-slate-600">{record.clientSub}</span>}
        </button>
      </td>
      {columns.map(([key, value]) => <td role="cell" key={key} className={cell}>
        <span className="mb-0.5 block text-xs font-medium text-slate-600 xl:hidden">{t(key)}</span>
        {value}
      </td>)}
    </tr>
  );
}

function RecordDetails({ record, ready, error, retry, users, canManage, onClose, onChanged }) {
  const { t } = useTranslation();
  const assigned = record.raw.assignedTo || record.raw.assignedAdmin;
  const assignees = assigned?._id && !users.some((user) => user._id === assigned._id) ? [assigned, ...users] : users;
  return (
    <AdminDialog labelledBy="b2b-detail-title" onClose={onClose} className="inset-y-0 end-0 start-auto m-0 h-dvh max-h-none w-full max-w-xl overflow-y-auto">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white p-4">
        <div className="min-w-0">
          <h2 id="b2b-detail-title" className="mb-1 break-words text-xl font-semibold">{record.clientName || "—"}</h2>
          <div className="flex flex-wrap gap-1">
            <TypeBadge kind={record._kind} t={t} />
            <StatusBadge kind={record._kind} status={record.status} t={t} />
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label={t("admin.activity.close_details")} className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-200 hover:bg-slate-100">
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>
      <div className="space-y-3 p-4">
        {error && <ErrorState retry={retry} />}
        {!ready && !error && <p role="status">{t("commerce.loading")}</p>}
        {ready && (record._kind === "lead"
          ? <LeadDetails lead={record.raw} users={assignees} canManage={canManage} onChanged={onChanged} />
          : <QuotationDetails quotation={record.raw} users={assignees} canManage={canManage} onChanged={onChanged} />)}
      </div>
    </AdminDialog>
  );
}

function LeadDetails({ lead, users, canManage, onChanged }) {
  const { lang, t } = useTranslation();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [finalValue, setFinalValue] = useState("");
  const [orderReference, setOrderReference] = useState("");
  const [lostReason, setLostReason] = useState("");
  const [lostExplanation, setLostExplanation] = useState("");

  const timeline = useMemo(() => {
    if (!lead) return [];
    return [
      { at: lead.createdAt, label: t("admin.leads.lead_created"), detail: lead.source || t("admin.leads.unknown_source") },
      ...(lead.statusHistory || [])
        .filter((item) => item.previousStatus)
        .map((item) => ({
          at: item.changedAt,
          label: t("admin.leads.status_transition", {
            from: STATUS_META.lead[item.previousStatus] ? t(STATUS_META.lead[item.previousStatus].labelKey) : item.previousStatus,
            to: STATUS_META.lead[item.newStatus] ? t(STATUS_META.lead[item.newStatus].labelKey) : item.newStatus,
          }),
          detail: item.changedBy?.fullName || t("admin.leads.system"),
        })),
      ...(lead.assignmentHistory || []).map((item) => ({
        at: item.changedAt,
        label: t("admin.leads.assignment_changed"),
        detail: item.newAssignee?.fullName || t("admin.leads.unassigned"),
      })),
      ...(lead.notes || []).map((item) => ({
        at: item.createdAt,
        label: t("admin.leads.internal_note"),
        detail: t("admin.leads.note_by_author", { author: item.author?.fullName || t("admin.shell.admin"), content: item.content }),
      })),
    ].sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [lead, t]);

  async function act(callback, message) {
    try {
      setSaving(true);
      await callback();
      toast.success(message);
      await onChanged();
    } catch (error) {
      toast.error(error?.response?.data?.message || t("admin.leads.update_failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Section title={t("admin.leads.customer")}>
        <ConversionLink kind="lead" id={lead._id} />
        <Info icon={Phone} label={t("admin.leads.phone")} value={lead.phone} />
        <Info icon={Mail} label={t("admin.leads.email")} value={lead.email} />
        <Info label={t("admin.leads.company")} value={lead.company} />
        <Info label={t("admin.leads.wilaya")} value={lead.wilaya} />
      </Section>
      <Section title={t("admin.leads.interest")}>
        <Info icon={Package} label={t("admin.leads.product")} value={`${lead.productName} × ${lead.quantity}`} />
        <Info label={t("admin.leads.estimated_value")} value={lead.estimatedValue != null ? money(lead.estimatedValue, lang) : null} />
        <Info label={t("admin.leads.final_value")} value={lead.finalValue != null ? money(lead.finalValue, lang) : null} />
        <Info label={t("admin.leads.order_reference")} value={lead.orderReference} />
        <Info label={t("admin.quotations.notes")} value={lead.message} />
        <details><summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold">{t("commerce.source")}</summary>
          <Info label={t("admin.leads.source_medium")} value={[lead.source, lead.medium].filter(Boolean).join(" / ")} />
          <Info label={t("admin.leads.campaign")} value={lead.campaign} />
          <Info label={t("admin.leads.referrer")} value={lead.referrer} />
          <Info label={t("admin.leads.landing_page")} value={lead.landingPage} />
        </details>
      </Section>
      <Section title={t("admin.leads.management")}>
        <label className="text-xs font-semibold text-slate-600" htmlFor="b2b-assignee">{t("admin.leads.assigned_employee")}</label>
        <select id="b2b-assignee"
          disabled={!canManage || saving}
          value={lead.assignedTo?._id || ""}
          onChange={(e) => act(() => assignLead(lead._id, e.target.value || null), t("admin.leads.lead_assigned"))}
          className="mt-2 w-full rounded-2xl border p-3"
        >
          <option value="">{t("admin.leads.unassigned")}</option>
          {users.map((user) => (
            <option key={user._id} value={user._id}>{user.fullName}</option>
          ))}
        </select>
        <label className="block text-xs font-semibold text-slate-600" htmlFor="b2b-follow-up">{t("admin.leads.next_follow_up")}</label>
        <input id="b2b-follow-up"
          disabled={!canManage || saving}
          type="datetime-local"
          key={lead.nextFollowUpAt || "none"}
          defaultValue={toLocalDateTime(lead.nextFollowUpAt)}
          onBlur={(event) => {
            const value = event.target.value;
            if (value !== toLocalDateTime(lead.nextFollowUpAt)) {
              act(() => updateLead(lead._id, { nextFollowUpAt: value ? new Date(value).toISOString() : null }), t("admin.leads.follow_up_updated"));
            }
          }}
          className="mt-2 w-full rounded-2xl border p-3"
        />
        <label className="block text-xs font-semibold text-slate-600" htmlFor="b2b-lead-status">{t("admin.common.status")}</label>
        <select id="b2b-lead-status" disabled={!canManage || saving} value={status || lead.status} onChange={(e) => setStatus(e.target.value)} className="mt-2 w-full rounded-2xl border p-3">
          {LEAD_STATUSES.map((item) => (
            <option key={item} value={item}>{t(STATUS_META.lead[item].labelKey)}</option>
          ))}
        </select>
        {status === "won" && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <input type="number" min="0" value={finalValue} onChange={(e) => setFinalValue(e.target.value)} placeholder={t("admin.leads.final_value")} className="rounded-2xl border p-3" />
            <input value={orderReference} onChange={(e) => setOrderReference(e.target.value)} placeholder={t("admin.leads.order_reference")} className="rounded-2xl border p-3" />
          </div>
        )}
        {status === "lost" && (
          <div className="mt-3 space-y-3">
            <select value={lostReason} onChange={(e) => setLostReason(e.target.value)} className="w-full rounded-2xl border p-3">
              <option value="">{t("admin.leads.select_loss_reason")}</option>
              {Object.entries(LOST_REASONS).map(([key, value]) => (
                <option key={key} value={key}>{t(value)}</option>
              ))}
            </select>
            <textarea value={lostExplanation} onChange={(e) => setLostExplanation(e.target.value)} placeholder={t("admin.leads.optional_explanation")} className="w-full rounded-2xl border p-3" />
          </div>
        )}
        {status && status !== lead.status && (
          <button
            disabled={saving || (status === "won" && finalValue === "") || (status === "lost" && !lostReason)}
            onClick={() =>
              act(
                () =>
                  updateLeadStatus(lead._id, {
                    status,
                    ...(status === "won" ? { finalValue: Number(finalValue), orderReference } : {}),
                    ...(status === "lost" ? { lostReason, lostExplanation } : {}),
                  }),
                t("admin.leads.status_updated"),
              )
            }
            className="mt-3 w-full rounded-2xl bg-blue-600 p-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {t("admin.leads.save_status_change")}
          </button>
        )}
      </Section>
      <Section title={t("admin.leads.internal_notes")}>
        <div className="flex gap-2">
          <textarea
            aria-label={t("admin.leads.add_an_internal_note")}
            disabled={!canManage}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("admin.leads.add_an_internal_note")}
            className="min-h-20 min-w-0 flex-1 rounded-2xl border p-3 text-sm"
          />
          <button
            aria-label={t("admin.leads.add_an_internal_note")}
            disabled={!canManage || saving || !note.trim()}
            onClick={() => act(async () => { await addLeadNote(lead._id, note.trim()); setNote(""); }, t("admin.leads.note_added"))}
            className="self-end rounded-2xl bg-slate-900 p-3 text-white"
          >
            <MessageSquarePlus className="h-5 w-5" />
          </button>
        </div>
      </Section>
      <Section title={t("admin.leads.timeline")}>
        <div className="space-y-3">
          {timeline.map((item, index) => (
            <div key={`${item.at}-${index}`} className="border-s-2 border-blue-200 ps-4">
              <p className="text-sm font-semibold">{item.label}</p>
              <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
              <p className="mt-1 text-[10px] text-slate-400">{dateTime(item.at, lang)}</p>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

const CUSTOMER_TYPE_KEYS = {
  consumer: "admin.quotations.customer_consumer",
  contractor: "admin.quotations.customer_contractor",
  architect: "admin.quotations.customer_architect",
  designer: "admin.quotations.customer_designer",
  dealer: "admin.quotations.customer_dealer",
  distributor: "admin.quotations.customer_distributor",
  business: "admin.quotations.customer_business",
};

function QuotationDetails({ quotation, users, canManage, onChanged }) {
  const { lang, t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");

  async function act(callback, message) {
    try {
      setSaving(true);
      await callback();
      toast.success(message);
      await onChanged();
    } catch (error) {
      toast.error(error?.response?.data?.message || t("admin.quotations.could_not_update_status"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Section title={t("admin.leads.customer")}>
        {quotation.status === "approved" && <ConversionLink kind="quotation" id={quotation._id} />}
        <Info icon={Phone} label={t("admin.quotations.phone")} value={quotation.requester?.phone} />
        {quotation.requester?.email && <Info icon={Mail} label={t("admin.quotations.email")} value={quotation.requester.email} />}
        {quotation.requester?.company && <Info label={t("admin.quotations.company")} value={quotation.requester.company} />}
        <Info label={t("admin.quotations.address")} value={quotation.requester?.address} />
        <Info label={t("admin.quotations.notes")} value={quotation.requester?.notes} />
        <Info label={t("admin.leads.internal_notes")} value={quotation.adminNotes} />
        <Info label={t("admin.leads.value")} value={quotation.pricing?.total != null ? money(quotation.pricing.total, lang, quotation.pricing.currency) : null} />
        <Info
          label={t("admin.quotations.customer_type")}
          value={CUSTOMER_TYPE_KEYS[quotation.requester?.customerType] ? t(CUSTOMER_TYPE_KEYS[quotation.requester.customerType]) : quotation.requester?.customerType}
        />
      </Section>
      <Section title={t("admin.quotations.items")}>
        {(quotation.items || []).map((item, idx) => (
          <div key={idx}>
            <Info icon={Package} label={item.productSerialNumber ? `${t("admin.quotations.sn")} ${item.productSerialNumber}` : ""} value={`${item.productName} × ${item.quantity}`} />
            {item.note && <p className="mt-1 break-words text-sm text-slate-600">{item.note}</p>}
          </div>
        ))}
      </Section>
      <Section title={t("admin.leads.management")}>
        <label className="text-xs font-semibold text-slate-600" htmlFor="b2b-assignee">{t("admin.leads.assigned_employee")}</label>
        <select id="b2b-assignee"
          disabled={!canManage || saving}
          value={quotation.assignedAdmin?._id || ""}
          onChange={(e) => act(() => assignQuotation(quotation._id, e.target.value || null), t("admin.leads.lead_assigned"))}
          className="mt-2 w-full rounded-2xl border p-3"
        >
          <option value="">{t("admin.leads.unassigned")}</option>
          {users.map((user) => (
            <option key={user._id} value={user._id}>{user.fullName}</option>
          ))}
        </select>
        <FilterSelect label={t("admin.common.status")} value={status || quotation.status} onChange={setStatus}
          options={QUOTATION_STATUSES.map((item) => [item, t(STATUS_META.quotation[item].labelKey)])} disabled={!canManage || saving} />
        {status && status !== quotation.status && canManage && <>
          <textarea aria-label={t("admin.quotations.notes")} placeholder={t("admin.quotations.notes")} value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} className="w-full rounded-lg border border-slate-300 p-3 text-sm" />
          <button type="button" disabled={saving} onClick={() => act(async () => {
            await updateQuotationStatus(quotation._id, status, note.trim() || undefined);
            setStatus("");
            setNote("");
          }, t("admin.quotations.quotation_status_updated"))} className="min-h-11 rounded-lg bg-blue-700 px-3 text-sm font-semibold text-white disabled:opacity-50">
            {t("admin.leads.save_status_change")}
          </button>
        </>}
      </Section>
      {quotation.statusHistory?.length > 0 && <details className="rounded-lg border border-slate-200 px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{t("admin.leads.timeline")}</summary>
        <ol className="space-y-2 pb-3">
          {quotation.statusHistory.map((item, index) => (
            <li key={item._id || index} className="border-s-2 border-blue-200 ps-3 text-sm">
              <StatusBadge kind="quotation" status={item.status} t={t} />
              <p className="mt-1 text-xs text-slate-600">{dateTime(item.changedAt, lang)} {item.changedBy?.fullName}</p>
              {item.note && <p className="break-words">{item.note}</p>}
            </li>
          ))}
        </ol>
      </details>}

    </>
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3">
      <h3 className="mb-4 font-bold">{title}</h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
function Info({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white p-3">
      {label && (
        <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
          {Icon && <Icon className="h-3 w-3" />}
          {label}
        </p>
      )}
      <p className="mt-1 break-words text-sm font-medium text-slate-800">{value || "—"}</p>
    </div>
  );
}
