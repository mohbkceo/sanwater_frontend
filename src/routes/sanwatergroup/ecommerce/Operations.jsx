import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { commerce } from "@/services/ecommerce";
import { commerceRoutes } from "@/configs/routes/routesConfig";
import {
  Field,
  ErrorBox,
  Frame,
  Pager,
  money,
  formatDate,
  toLocalDateTime,
  message,
  useCommerceCopy,
  useRemote,
} from "@/components/ecommerce/shared";
const base = "/sanwater/admins/secure/ecommerce";
export function Settings() {
  const { t } = useCommerceCopy(),
    { data, error } = useRemote("/settings");
  const { can } = usePermissions();
  return (
    <Frame title={t("settings")}>
      <ErrorBox error={error} />
      {data && (
        <dl className="ec-summary">
          {[
            "checkoutEnabled",
            "partialPaymentsEnabled",
            "transactionsAvailable",
          ].map((k) => (
            <div key={k}>
              <dt>{t(k)}</dt>
              <dd>{t(data[k] ? "yes" : "no")}</dd>
            </div>
          ))}
        </dl>
      )}
      {can(PERMISSIONS.PRODUCTS.MANAGE) && <Link className="ec-link" to={commerceRoutes.shipping}>{t("shippingSettings")}</Link>}
    </Frame>
  );
}
export function Customers() {
  const { t } = useCommerceCopy(),
    [phone, setPhone] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    { data, error } = useRemote(
      `/customers?page=${page}&phone=${encodeURIComponent(search)}`,
    );
  return (
    <Frame title={t("customers")}>
      <form
        className="ec-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(phone);
          setPage(1);
        }}
      >
        <Field label={t("phone")}>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <button>{t("search")}</button>
      </form>
      <ErrorBox error={error} />
      <div className="ec-table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("name")}</th>
              <th>{t("phone")}</th>
              <th>{t("followUp")}</th>
            </tr>
          </thead>
          <tbody>
            {data?.customers.map((c) => (
              <tr key={c._id}>
                <td>
                  <Link to={`${base}/customers/${c._id}`}>{c.name}</Link>
                </td>
                <td dir="ltr">{c.phone}</td>
                <td>{c.nextFollowUpAt && formatDate(c.nextFollowUpAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} count={data?.count || 0} onChange={setPage} />
    </Frame>
  );
}
export function CustomerDetail() {
  const { id } = useParams(),
    { t } = useCommerceCopy(),
    [page, setPage] = useState(1),
    { data, error, reload } = useRemote(`/customers/${id}?page=${page}`),
    [notes, setNotes] = useState(null),
    [followUp, setFollowUp] = useState(null),
    [secondaryPhone, setSecondary] = useState(null),
    [saveError, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    try {
      await commerce(`/customers/${id}`, "patch", {
        revision: data.customer.revision,
        notes: notes ?? data.customer.notes,
        secondaryPhone: secondaryPhone ?? data.customer.secondaryPhone ?? "",
        nextFollowUpAt:
          followUp === null
            ? data.customer.nextFollowUpAt || null
            : followUp
              ? new Date(followUp).toISOString()
              : null,
      });
      reload();
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <Frame title={data?.customer.name || t("customer")}>
      <ErrorBox error={error || saveError} />
      {data && (
        <>
          <p dir="ltr">{data.customer.phone}</p>
          <p>
            {t("totalOrders")}: {data.stats.orderCount} ·{" "}
            {t("realizedPurchases")}: {money(data.stats.realizedPurchases)}
          </p>
          <form onSubmit={save} className="ec-section">
            <div className="ec-grid">
              <Field label={t("notes")}>
                <textarea
                  value={notes ?? data.customer.notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
              <Field label={t("phone")}>
                <input
                  type="tel"
                  value={secondaryPhone ?? data.customer.secondaryPhone ?? ""}
                  onChange={(e) => setSecondary(e.target.value)}
                />
              </Field>
              <Field label={t("followUp")}>
                <input
                  type="datetime-local"
                  value={
                    followUp ??
                    toLocalDateTime(data.customer.nextFollowUpAt) ??
                    ""
                  }
                  onChange={(e) => setFollowUp(e.target.value)}
                />
              </Field>
            </div>
            <button>{t("save")}</button>
          </form>
          <h2>{t("orders")}</h2>
          {data.orders.map((o) => (
            <p key={o._id}>
              <Link to={`${base}/orders/${o._id}`}>{o.orderNumber}</Link> ·{" "}
              {t(o.commercialStatus)} · {money(o.financials.total)}
            </p>
          ))}
          <Pager page={page} count={data.count} onChange={setPage} />
        </>
      )}
    </Frame>
  );
}
