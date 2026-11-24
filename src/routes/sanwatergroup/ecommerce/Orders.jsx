import { commerceRoutes } from "@/configs/routes/routesConfig";
import useDebouncedValue from "@/hooks/useDebouncedValue";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { usePermissions } from "@/hooks/usePermissions";
import { commerce } from "@/services/ecommerce";
import {
  Field,
  ErrorBox,
  Frame,
  Pager,
  money,
  formatDate,
  message,
  useCommerceCopy,
  useRemote,
  Summary,
} from "@/components/ecommerce/shared";
import OrderForm from "@/components/ecommerce/OrderForm";
import { ACQUISITION_CHANNELS, channelKey } from "@/lib/i18n_commerce";
import { normalizeToken } from "@/lib/landingLinks";
const base = "/sanwater/admins/secure/ecommerce";
const statuses = [
  "NEW",
  "CONFIRMED",
  "PREPARING",
  "READY_TO_SHIP",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FAILED_DELIVERY",
  "RETURNING",
  "RETURNED",
  "CANCELLED",
];

function VariantSnapshot({ item }) {
  const { t } = useCommerceCopy();
  const options = Object.entries(item.options || {}).map(([name, value]) => `${name} · ${value}`);
  const reference = item.sku || item.variantId;
  return (
    <>
      {options.length > 0 && <p>{options.join(" / ")}</p>}
      {reference && <p className="ec-muted">{t(item.sku ? "sku" : "variant")} <bdi>{reference}</bdi></p>}
    </>
  );
}

// Acquisition snapshot taken from the visitor's analytics session at checkout.
function AcquisitionSummary({ attribution }) {
  const { t } = useCommerceCopy();
  if (!attribution) return null;
  const parts = [attribution.source, attribution.campaign].filter(Boolean);
  return parts.length ? <p className="ec-muted"><bdi dir="ltr">{parts.join(" · ")}</bdi></p>
    : attribution.channel ? <p className="ec-muted">{t(channelKey(attribution.channel))}</p> : null;
}

function Acquisition({ attribution }) {
  const { t } = useCommerceCopy();
  if (!attribution) return <p className="ec-muted">{t("noAttribution")}</p>;
  const rows = [
    ["channel", attribution.channel && t(channelKey(attribution.channel))],
    ["acquisitionSource", attribution.source],
    ["medium", attribution.medium],
    ["campaign", attribution.campaign],
    ["adContent", attribution.content],
    ["keyword", attribution.term],
    ["campaignId", attribution.utmId],
    ["landingPage", attribution.landingPage],
    ["attributionModel", attribution.model && t(`model_${attribution.model}`)],
  ].filter(([, value]) => value);
  return (
    <dl className="ec-acquisition">
      {rows.map(([label, value]) => (
        <div key={label}><dt>{t(label)}</dt><dd><bdi>{value}</bdi></dd></div>
      ))}
    </dl>
  );
}

function Destination({ delivery, withAddress = false }) {
  const { t } = useCommerceCopy();
  if (!delivery) return null;
  const location = [delivery.wilayaName || delivery.wilayaCode, delivery.communeName || delivery.communeCode].filter(Boolean);
  return (
    <>
      {location.length > 0 && <p>{location.join(" · ")}</p>}
      {delivery.deliveryType && <p>{t(delivery.deliveryType)}</p>}
      {withAddress && (delivery.office?.name || delivery.address) && (
        <p>{[delivery.office?.name, delivery.office?.address || delivery.address].filter(Boolean).join(" · ")}</p>
      )}
    </>
  );
}

export function Orders() {
  const { t } = useCommerceCopy(),
    { can } = usePermissions(),
    [params, setParams] = useSearchParams();
  const page = Number(params.get("page") || 1);
  const search = useDebouncedValue((params.get("search") || "").trim());
  const requestParams = new URLSearchParams(params);
  if (search) requestParams.set("search", search);
  else requestParams.delete("search");
  const { data, error, reload, loading } = useRemote(`/orders?${requestParams}`);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const staff = useRemote(moreFiltersOpen ? "/staff" : null);
  const bulkStatuses = [
    ...(can("ecommerce.confirm") ? ["CONFIRMED"] : []),
    ...(can("ecommerce.fulfill") ? ["PREPARING", "READY_TO_SHIP"] : []),
  ];
  const showBulk = bulkStatuses.length > 0;
  const [selected, setSelected] = useState([]),
    [bulkTarget, setBulkTarget] = useState("CONFIRMED"),
    [result, setResult] = useState(""),
    [busy, setBusy] = useState(false);
  const target = bulkStatuses.includes(bulkTarget) ? bulkTarget : bulkStatuses[0];
  const advancedCount = ["stage", "source", "channel", "campaign", "acquisitionSource", "from", "to", "sort", "assignment"].filter((key) => params.has(key)).length;

  function filter(key, value) {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    next.set("page", "1");
    setSelected([]);
    setParams(next, { replace: key === "search" });
  }
  async function bulk() {
    setBusy(true);
    try {
      const results = await commerce("/orders/bulk/action", "post", {
        target,
        orders: data.orders
          .filter((o) => selected.includes(o._id))
          .map((o) => ({
            id: o._id,
            revision: o.revision,
            requestId: crypto.randomUUID(),
          })),
      });
      setResult(
        results
          .filter((r) => r.error)
          .map((r) => r.error)
          .join(" · ") || t("saved"),
      );
      setSelected([]);
      reload();
    } catch (e) {
      setResult(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Frame
      title={t("orders")}
      actions={
        <>
          <Link className="ec-link" to={commerceRoutes.settings}>{t("settings")}</Link>
          {can("ecommerce.create") && (
            <Link className="ec-link ec-primary" to={`${base}/orders/new`}>
              {t("newOrder")}
            </Link>
          )}
          {can("ecommerce.import") && (
            <Link className="ec-link" to={`${base}/imports`}>
              {t("imports")}
            </Link>
          )}
        </>
      }
    >
      <div className="ec-grid">
        <Field label={t("search")}>
          <input
            value={params.get("search") || ""}
            onChange={(e) => filter("search", e.target.value)}
          />
        </Field>
        <Field label={t("status")}>
          <select value={params.get("commercialStatus") || ""} onChange={(event) => filter("commercialStatus", event.target.value)}>
            <option value="">{t("all")}</option>
            {statuses.map((status) => <option key={status} value={status}>{t(status)}</option>)}
          </select>
        </Field>
      </div>
      <details className="mt-3" onToggle={(event) => setMoreFiltersOpen(event.currentTarget.open)}>
        <summary>{t("moreFilters")}{advancedCount > 0 && <span className="ms-1">({advancedCount})</span>}</summary>
        <div className="ec-grid">
        {[
          [
            "stage",
            "stage",
            [
              "PENDING",
              "CONFIRMED",
              "PREPARING",
              "IN_PRODUCTION",
              "PREPARED",
              "READY_TO_SHIP",
            ],
          ],
          [
            "source",
            "source",
            [
              "landing",
              "storefront",
              "manual",
              "import",
              "lead",
              "quotation",
              "migration",
            ],
          ],
        ].map(([key, label, options]) => (
          <Field key={key} label={t(label)}>
            <select
              value={params.get(key) || ""}
              onChange={(e) => filter(key, e.target.value)}
            >
              <option value="">{t("all")}</option>
              {options.map((v) => (
                <option key={v} value={v}>
                  {t(v)}
                </option>
              ))}
            </select>
          </Field>
        ))}
        <Field label={t("channel")}>
          <select value={params.get("channel") || ""} onChange={(e) => filter("channel", e.target.value)}>
            <option value="">{t("all")}</option>
            {ACQUISITION_CHANNELS.map((channel) => <option key={channel} value={channel}>{t(channelKey(channel))}</option>)}
          </select>
        </Field>
        {/* Typed names are normalized like the link builder ("Summer Promotion" -> summer_promotion). */}
        {[["campaign", 100], ["acquisitionSource", 60]].map(([key, max]) => (
          <Field key={key} label={t(key)}>
            <input key={params.get(key) || ""} defaultValue={params.get(key) || ""} dir="ltr"
              onBlur={(e) => { const value = normalizeToken(e.target.value, max); if (value !== (params.get(key) || "")) filter(key, value); }}
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
          </Field>
        ))}
        <Field label={t("from")}>
          <input
            type="date"
            value={params.get("from") || ""}
            onChange={(e) => filter("from", e.target.value)}
          />
        </Field>
        <Field label={t("to")}>
          <input
            type="date"
            value={params.get("to") || ""}
            onChange={(e) => filter("to", e.target.value)}
          />
        </Field>
        <Field label={t("date")}>
          <select
            value={params.get("sort") || "newest"}
            onChange={(e) => filter("sort", e.target.value)}
          >
            <option value="newest">{t("newest")}</option>
            <option value="oldest">{t("oldest")}</option>
          </select>
        </Field>
        <Field label={t("employee")}>
          <select
            value={params.get("assignment") || ""}
            onChange={(e) => filter("assignment", e.target.value)}
          >
            <option value="">{t("all")}</option>
            {staff.data?.map((u) => (
              <option key={u._id} value={u._id}>
                {u.fullName}
              </option>
            ))}
          </select>
        </Field>
      </div>
      </details>
      <div className="ec-toolbar ec-section">
        {[
          ["commercialStatus", "NEW", "pendingConfirmation"],
          ["important", "true", "important"],
          ["issues", "true", "issues"],
          ["commercialStatus", "READY_TO_SHIP", "READY_TO_SHIP"],
        ].map(([key, value, label]) => (
          <button
            key={label}
            aria-pressed={params.get(key) === value}
            onClick={() => filter(key, params.get(key) === value ? "" : value)}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <ErrorBox error={error} />
      {result && <p role="status">{result}</p>}
      {loading && <p role="status" className="ec-muted">{t("loading")}</p>}
      <div className="ec-table-wrap ec-order-list">
        <table role="table">
          <thead role="rowgroup">
            <tr role="row">
              {showBulk && <th scope="col" role="columnheader" aria-label={t("bulk")}></th>}
              {[
                "orders",
                "customer",
                "products",
                "status",
                "stage",
                "amount",
                "issues",
              ].map((k) => (
                <th key={k} scope="col" role="columnheader">{t(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {data?.orders.map((o) => (
              <tr role="row" key={o._id}>
                {showBulk && <td role="cell">
                  <input
                    aria-label={o.orderNumber}
                    type="checkbox"
                    checked={selected.includes(o._id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, o._id]
                          : selected.filter((id) => id !== o._id),
                      )
                    }
                  />
                </td>}
                <td role="cell" className="ec-order-heading">
                  <Link to={`${base}/orders/${o._id}`}>{o.orderNumber}</Link>
                  <p className="ec-muted">
                    <time dateTime={o.createdAt}>{formatDate(o.createdAt)}</time> · {t(o.source)}
                  </p>
                  <AcquisitionSummary attribution={o.attribution} />
                </td>
                <td role="cell" className="ec-order-heading">
                  <span className="ec-order-mobile-label">{t("customer")}</span>
                  {o.customer.name}
                  <p dir="ltr">{o.customer.phone}</p>
                  <div className="ec-muted"><Destination delivery={o.delivery} /></div>
                </td>
                <td role="cell" className="ec-order-heading">
                  <span className="ec-order-mobile-label">{t("products")}</span>
                  {o.items.map((i) => (
                    <div key={`${i.productId}:${i.variantId || i.sku}`}>
                      {i.quantity} × {i.name}
                      <VariantSnapshot item={i} />
                    </div>
                  ))}
                </td>
                <td role="cell"><span className="ec-order-mobile-label">{t("status")}</span>
                  <span className="ec-badge">{t(o.commercialStatus)}</span>
                </td>
                <td role="cell"><span className="ec-order-mobile-label">{t("stage")}</span>{t(o.fulfillment.stage)}</td>
                <td role="cell"><span className="ec-order-mobile-label">{t("amount")}</span>{money(o.financials.total)}</td>
                <td role="cell"><span className="ec-order-mobile-label">{t("issues")}</span>
                  {o.important && <p>{t("important")}</p>}
                  {o.issues.filter((i) => i.status === "OPEN").length || "—"}
                  {o.confirmation.followUpAt && (
                    <p>{formatDate(o.confirmation.followUpAt)}</p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data?.count === 0 && <p>{t("empty")}</p>}
      {showBulk && selected.length > 0 && (
        <div className="ec-toolbar">
          <select
            aria-label={t("status")}
            value={target}
            onChange={(e) => setBulkTarget(e.target.value)}
          >
            {bulkStatuses              .map((s) => (
                <option value={s} key={s}>
                  {t(s)}
                </option>
              ))}
          </select>
          <button disabled={busy} onClick={bulk}>
            {t("bulk")} ({selected.length})
          </button>
        </div>
      )}
      <Pager
        page={page}
        count={data?.count || 0}
        onChange={(p) => {
          const next = new URLSearchParams(params);
          next.set("page", p);
          setParams(next);
          setSelected([]);
        }}
      />
    </Frame>
  );
}
export function NewOrder() {
  const { t } = useCommerceCopy(),
    [params] = useSearchParams(),
    kind = params.get("conversion"),
    id = params.get("id"),
    { data, error } = useRemote(
      kind && id ? `/conversion-source/${kind}/${id}` : null,
    );
  return (
    <Frame title={t("newOrder")}>
      <ErrorBox error={error} />
      {(!kind || data) && (
        <OrderForm draft={data} sourceKind={kind || ""} sourceId={id || ""} />
      )}
    </Frame>
  );
}
export function EditOrder() {
  const { id } = useParams(),
    { t } = useCommerceCopy(),
    { data, error } = useRemote(`/orders/${id}`);
  return (
    <Frame title={t("edit")}>
      <ErrorBox error={error} />
      {data && <OrderForm key={`${id}:${data.revision}`} existing={data} />}
    </Frame>
  );
}
export function OrderDetails() {
  const { id } = useParams(),
    { t } = useCommerceCopy(),
    { can } = usePermissions(),
    { data: o, error, reload } = useRemote(`/orders/${id}`);
  const [actionError, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [reason, setReason] = useState("");
  async function act(data) {
    setBusy(true);
    setError("");
    try {
      await commerce(`/orders/${id}/actions`, "post", {
        ...data,
        revision: o.revision,
        requestId: crypto.randomUUID(),
      });
      reload();
    } catch (e) {
      setError(message(e));
      if (e.response?.status === 409) reload();
    } finally {
      setBusy(false);
    }
  }
  if (!o)
    return (
      <Frame title={t("orders")}>
        <ErrorBox error={error} />
      </Frame>
    );
  const primary = o.availableActions.find(
    (s) => !["CANCELLED", "RETURNING"].includes(s),
  );
  const requiresProduction =
    o.commercialStatus === "PREPARING" && o.fulfillment.requiresProduction;
  const productionAction = requiresProduction
    ? o.availableOperations?.find((a) =>
        ["productionStart", "productionFinish"].includes(a),
      )
    : null;
  return (
    <Frame
      title={o.orderNumber}
      actions={
        <>
          {primary && (
            <button
              className="ec-primary"
              disabled={busy}
              onClick={() => act({ action: "transition", target: primary })}
            >
              {t(`action_${primary}`)}
            </button>
          )}
          {!primary && productionAction && can("ecommerce.fulfill") && (
            <button
              className="ec-primary"
              disabled={busy}
              onClick={() => act({ action: productionAction })}
            >
              {t(productionAction)}
            </button>
          )}
          <Link to={`${base}/orders`}>{t("back")}</Link>
        </>
      }
    >
      <ErrorBox error={error || actionError} />
      <div className="ec-toolbar">
        <span className="ec-badge">{t(o.commercialStatus)}</span>
        <span>{t(o.fulfillment.stage)}</span>
        <span>{t(o.source)}</span>
        <time dateTime={o.createdAt}>{formatDate(o.createdAt)}</time>
        {can("ecommerce.assign") && (
          <button
            disabled={busy}
            onClick={() =>
              act({ action: "important", important: !o.important })
            }
            aria-pressed={o.important}
          >
            {t("important")}
          </button>
        )}
        {o.commercialStatus === "NEW" && can("ecommerce.edit") && (
          <Link to={`${base}/orders/${id}/edit`}>{t("edit")}</Link>
        )}
      </div>
      <div className="ec-layout ec-section">
        <section>
          <h2>{t("customer")}</h2>
          <p>{o.customer.name}</p>
          <a href={`tel:${o.customer.phone}`} dir="ltr">
            {o.customer.phone}
          </a>
          <Destination delivery={o.delivery} withAddress />
          <h2 className="ec-section">{t("products")}</h2>
          {o.items.map((i) => (
            <div key={`${i.productId}:${i.variantId || i.sku}`} className="ec-panel">
              <b>
                {i.quantity} × {i.name}
              </b>
              <VariantSnapshot item={i} />
              <p>
                {money(i.unitPrice)} · {t("discount")}: {money(i.discount)} ·{" "}
                {money(i.lineTotal)}
              </p>
            </div>
          ))}
          <Summary quote={o} />
        </section>
        <section>
          <h2>{t("payment")}</h2>
          {["paid", "collected", "refunded"].map((k) => (
            <p key={k}>
              {t(k)}: {money(o.payment[k])}
            </p>
          ))}
          <p>
            <b>
              {t("outstanding")}: {money(o.outstandingBalance)}
            </b>
          </p>
          <h2 className="ec-section">{t("acquisition")}</h2>
          <Acquisition attribution={o.attribution} />
          <h2 className="ec-section">{t("shipment")}</h2>
          <p>
            {o.shipment?.agency} · {o.shipment?.trackingNumber}
          </p>
          <p>{o.shipment?.externalState}</p>
          <h2 className="ec-section">{t("confirmation")}</h2>
          {o.confirmation.attempts.map((a, n) => (
            <p key={n}>
              {t(a.outcome)} · {formatDate(a.at)} · {a.note}
            </p>
          ))}
          {o.confirmation.followUpAt && (
            <p>
              {t("followUp")}: {formatDate(o.confirmation.followUpAt)}
            </p>
          )}
        </section>
      </div>
      <OrderActions key={o.revision} order={o} act={act} busy={busy} />
      {o.availableActions.some((s) => s !== primary) && (
        <details>
          <summary>{t("status")}</summary>
          <Field label={t("reason")}>
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="ec-toolbar">
            {o.availableActions
              .filter((s) => s !== primary)
              .map((s) => (
                <button
                  disabled={
                    busy ||
                    (["CANCELLED", "RETURNING"].includes(s) && !reason.trim())
                  }
                  key={s}
                  onClick={() =>
                    act({ action: "transition", target: s, reason })
                  }
                >
                  {t(`action_${s}`)}
                </button>
              ))}
          </div>
        </details>
      )}
      <section className="ec-section">
        <h2>{t("issues")}</h2>
        {o.issues.map((i) => (
          <div className="ec-panel" key={i._id}>
            <b>
              {i.type} · {t(i.severity)} · {t(i.status)}
            </b>
            <p>
              {i.description} · {i.responsibleTeam}
            </p>
            {i.status === "OPEN" && can("ecommerce.resolve") && (
              <button
                disabled={busy}
                onClick={() => act({ action: "resolve", issueId: i._id })}
              >
                {t("resolve")}
              </button>
            )}
          </div>
        ))}
      </section>
      <section className="ec-section">
        <h2>{t("notes")}</h2>
        {o.internalNotes.map((n, i) => (
          <p key={i}>
            {n.content} · {formatDate(n.at)}
          </p>
        ))}
      </section>
      <section className="ec-section">
        <h2>{t("timeline")}</h2>
        <ol className="ec-timeline">
          {[...o.events].reverse().map((e, n) => (
            <li key={n}>
              <b>{t(e.kind)}</b>
              {e.data?.after && <span> · {t(e.data.after)}</span>}
              <p className="ec-muted">
                {formatDate(e.at)} · #{e.revision}
              </p>
              {e.data?.reason && <p>{e.data.reason}</p>}
            </li>
          ))}
        </ol>
      </section>
    </Frame>
  );
}
function OrderActions({ order, act, busy }) {
  const { t } = useCommerceCopy(),
    { can } = usePermissions(),
    [values, setValues] = useState({}),
    [action, setAction] = useState(
      order.commercialStatus === "READY_TO_SHIP" &&
        !order.shipment?.trackingNumber
        ? "shipment"
        : "note",
    );
  const [expanded, setExpanded] = useState(action === "shipment");
  const options = [
    ["note", "edit"],
    ["confirmation", "confirm"],
    ["issue", "issue"],
    ["shipment", "ship"],
    ["payment", "payment"],
    ["assign", "assign"],
    ["restock", "inventory"],
  ].filter(
    ([a, p]) => can(`ecommerce.${p}`) && order.availableOperations?.includes(a),
  );
  const staff = useRemote(can("ecommerce.assign") ? "/staff" : null);
  const input = (key, type = "text") => (
    <Field label={t(key)}>
      <input
        type={type}
        value={values[key] || ""}
        onChange={(e) => setValues({ ...values, [key]: e.target.value })}
      />
    </Field>
  );
  function submit(e) {
    e.preventDefault();
    let payload = { action };
    if (action === "note") payload.note = values.note;
    if (action === "confirmation")
      payload = {
        ...payload,
        outcome: values.outcome || "NO_ANSWER",
        ...(values.followUp
          ? { followUpAt: new Date(values.followUp).toISOString() }
          : {}),
        ...(values.note ? { note: values.note } : {}),
      };
    if (action === "issue")
      payload = {
        ...payload,
        type: values.type,
        severity: values.severity || "INFO",
        blocking: Boolean(values.blocking),
        ...(values.team ? { responsibleTeam: values.team } : {}),
        ...(values.note ? { note: values.note } : {}),
      };
    if (action === "shipment")
      payload = {
        ...payload,
        agency: values.agency,
        trackingNumber: values.trackingNumber,
        ...(values.externalState
          ? { externalState: values.externalState }
          : {}),
      };
    if (action === "payment")
      payload = {
        ...payload,
        amount: Number(values.amount),
        paymentKind: values.paymentKind || "collected",
      };
    if (action === "assign") payload.assignment = values.assignment || null;
    if (action === "restock") payload.reason = values.reason;
    act(payload);
  }
  if (!options.length) return null;
  return (
    <details
      open={expanded}
      onToggle={(e) => setExpanded(e.currentTarget.open)}
    >
      <summary>
        {t("add")} · {t("notes")} / {t("issues")} / {t("shipment")}
      </summary>
      <form onSubmit={submit}>
        <Field label={t("type")}>
          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setValues({});
            }}
          >
            {!options.some(([a]) => a === action) && (
              <option value="">—</option>
            )}
            {options.map(([a]) => (
              <option key={a} value={a}>
                {t(a)}
              </option>
            ))}
          </select>
        </Field>
        <div className="ec-grid">
          {["note", "issue", "confirmation"].includes(action) && input("note")}
          {action === "confirmation" && (
            <>
              <Field label={t("confirmation")}>
                <select
                  value={values.outcome || "NO_ANSWER"}
                  onChange={(e) =>
                    setValues({ ...values, outcome: e.target.value })
                  }
                >
                  <option value="NO_ANSWER">{t("noAnswer")}</option>
                  <option value="POSTPONED">{t("postpone")}</option>
                </select>
              </Field>
              {input("followUp", "datetime-local")}
            </>
          )}
          {action === "issue" && (
            <>
              {input("type")}
              {input("team")}
              <Field label={t("severity")}>
                <select
                  value={values.severity || "INFO"}
                  onChange={(e) =>
                    setValues({ ...values, severity: e.target.value })
                  }
                >
                  {["INFO", "WARNING", "CRITICAL"].map((v) => (
                    <option key={v} value={v}>
                      {t(v)}
                    </option>
                  ))}
                </select>
              </Field>
              <label className="ec-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(values.blocking)}
                  onChange={(e) =>
                    setValues({ ...values, blocking: e.target.checked })
                  }
                />
                {t("blocking")}
              </label>
            </>
          )}
          {action === "shipment" && (
            <>
              {input("agency")}
              {input("trackingNumber")}
              {input("externalState")}
            </>
          )}
          {action === "payment" && (
            <>
              {input("amount", "number")}
              <Field label={t("payment")}>
                <select
                  value={values.paymentKind || "collected"}
                  onChange={(e) =>
                    setValues({ ...values, paymentKind: e.target.value })
                  }
                >
                  {["paid", "collected", "refunded"].map((v) => (
                    <option key={v} value={v}>
                      {t(v)}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          {action === "assign" && (
            <Field label={t("employee")}>
              <select
                value={values.assignment || ""}
                onChange={(e) =>
                  setValues({ ...values, assignment: e.target.value })
                }
              >
                <option value="">{t("unassigned")}</option>
                {staff.data?.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.fullName}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {action === "restock" && input("reason")}
        </div>
        <button disabled={busy || !options.some(([a]) => a === action)}>
          {t("save")}
        </button>
      </form>
    </details>
  );
}
