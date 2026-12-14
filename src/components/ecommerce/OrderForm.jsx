import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { commerce } from "@/services/ecommerce";
import {
  getWilayas,
  getCommunes,
  getOffices,
} from "@/services/shipping/shippingServices";
import { usePermissions } from "@/hooks/usePermissions";
import {
  Field,
  ErrorBox,
  Summary,
  money,
  message,
  useCommerceCopy,
  useRemote,
} from "./shared";
const base = "/sanwater/admins/secure/ecommerce";
export default function OrderForm(props) {
  return props.product ? (
    <Form {...props} can={() => false} />
  ) : (
    <StaffForm {...props} />
  );
}
function StaffForm(props) {
  const { can } = usePermissions();
  return <Form {...props} can={can} />;
}
function Form({
  product: publicProduct,
  existing,
  draft,
  sourceKind = "",
  sourceId: initialSourceId = "",
  can,
}) {
  const isPublic = Boolean(publicProduct),
    { t } = useCommerceCopy(),
    navigate = useNavigate();
  const [params] = useSearchParams(),
    seed = existing || draft;
  const [search, setSearch] = useState("");
  const catalog = useRemote(
    isPublic
      ? null
      : `/catalog?sellable=true&limit=100&search=${encodeURIComponent(search)}`,
  );
  const products = isPublic ? [publicProduct] : catalog.data?.products || [];
  const [items, setItems] = useState(() =>
    seed
      ? seed.items.map((i) => ({
          productId: i.productId ? String(i.productId) : "",
          variantId: i.variantId || "",
          quantity: i.quantity,
        }))
      : [{ productId: publicProduct?._id || "", variantId: "", quantity: 1 }],
  );
  const [customer, setCustomer] = useState(
    seed?.customer || { name: "", phone: "", email: "" },
  );
  const [delivery, setDelivery] = useState(() =>
    existing
      ? {
          wilayaCode: existing.delivery.wilayaCode,
          communeCode: existing.delivery.communeCode,
          deliveryType: existing.delivery.deliveryType,
          ...(existing.delivery.deliveryType === "home"
            ? { address: existing.delivery.address }
            : { officeCode: existing.delivery.office?.code }),
        }
      : { wilayaCode: "", communeCode: "", deliveryType: "home", address: "" },
  );
  const [wilayas, setWilayas] = useState([]),
    [communes, setCommunes] = useState([]),
    [offices, setOffices] = useState([]);
  const [quoted, setQuoted] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [receipt, setReceipt] = useState(null);
  const [internalNote, setNote] = useState(""),
    [kind, setKind] = useState(sourceKind),
    [sourceId, setSourceId] = useState(initialSourceId),
    [website, setWebsite] = useState("");
  const [requiresProduction, setProduction] = useState(
    Boolean(existing?.fulfillment.requiresProduction),
  );
  const storageKey = `sanwater-order:${publicProduct?._id || (existing ? `${existing._id}:${existing.revision}` : 'manual')}`;
  const [initialKey] = useState(() => {
    const key = sessionStorage.getItem(storageKey) || crypto.randomUUID();
    sessionStorage.setItem(storageKey, key);
    return key;
  });
  const key = useRef(initialKey);
  const signature = JSON.stringify({ items, delivery });
  const quote = quoted?.signature === signature ? quoted.data : null;
  useEffect(() => {
    getWilayas()
      .then(setWilayas)
      .catch((e) => setError(message(e)));
  }, []);
  useEffect(() => {
    let active = true;
    if (!delivery.wilayaCode) return undefined;
    getCommunes(delivery.wilayaCode)
      .then((data) => {
        if (active) setCommunes(data);
      })
      .catch((e) => setError(message(e)));
    return () => {
      active = false;
    };
  }, [delivery.wilayaCode]);
  useEffect(() => {
    let active = true;
    if (
      !delivery.wilayaCode ||
      !delivery.communeCode ||
      delivery.deliveryType !== "stopDesk"
    )
      return undefined;
    getOffices(delivery.wilayaCode, delivery.communeCode)
      .then((data) => {
        if (active) setOffices(data);
      })
      .catch((e) => setError(message(e)));
    return () => {
      active = false;
    };
  }, [delivery.wilayaCode, delivery.communeCode, delivery.deliveryType]);
  async function review() {
    setBusy(true);
    setError("");
    try {
      const data = await commerce(
        isPublic ? "/quote" : "/admin/quote",
        "post",
        { items, delivery },
      );
      setQuoted({ signature, data });
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const changeItem = (index, patch) =>
    setItems((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  function changeDelivery(key, value) {
    if (key === "wilayaCode") {
      setCommunes([]);
      setOffices([]);
      setDelivery({
        wilayaCode: value,
        communeCode: "",
        deliveryType: "home",
        address: "",
      });
    } else if (key === "deliveryType")
      setDelivery({
        wilayaCode: delivery.wilayaCode,
        communeCode: delivery.communeCode,
        deliveryType: value,
        ...(value === "home" ? { address: "" } : { officeCode: "" }),
      });
    else if (key === "communeCode") {
      setOffices([]);
      setDelivery({
        ...delivery,
        communeCode: value,
        ...(delivery.deliveryType === "stopDesk" ? { officeCode: "" } : {}),
      });
    } else setDelivery({ ...delivery, [key]: value });
  }
  async function lookup() {
    try {
      const data = await commerce("/customers", "get", {
        phone: customer.phone,
      });
      if (data.customers[0]) {
        const c = data.customers[0];
        setCustomer({ name: c.name, phone: c.phone, email: c.email || "" });
      }
    } catch (e) {
      setError(message(e));
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (!quote) return;
    setBusy(true);
    setError("");
    try {
      const body = {
        customer: {
          name: customer.name,
          phone: customer.phone,
          email: customer.email || "",
        },
        items,
        delivery,
        expectedQuote: quote.quoteFingerprint,
        ...(isPublic
          ? {
              source:
                params.get("source") === "storefront"
                  ? "storefront"
                  : "landing",
              website,
              ...(params.get("utm_campaign")
                ? { campaign: params.get("utm_campaign").slice(0, 160) }
                : {}),
            }
          : {
              internalNote,
              ...(requiresProduction ? { requiresProduction: true } : {}),
            }),
      };
      const result = existing
        ? await commerce(`/orders/${existing._id}/actions`, "post", {
            action: "edit",
            revision: existing.revision,
            requestId: key.current,
            order: body,
          })
        : await commerce(
            isPublic
              ? "/checkout"
              : kind
                ? `/conversions/${kind}/${sourceId}`
                : "/orders",
            "post",
            body,
            key.current,
          );
      sessionStorage.removeItem(storageKey);
      if (isPublic) setReceipt(result);
      else navigate(`${base}/orders/${result._id}`);
    } catch (e) {
      setError(message(e));
      if (e.response?.status === 409) {
        setQuoted(null);
      }
    } finally {
      setBusy(false);
    }
  }
  if (receipt)
    return (
      <div className="ec-success" role="status">
        <h2>
          {t("received")} <b dir="ltr">{receipt.orderNumber}</b>
        </h2>
        <Summary quote={receipt} />
        <p>{t("confirmationHelp")}</p>
      </div>
    );
  return (
    <form onSubmit={submit}>
      <section className="ec-section">
        <h2>{t("products")}</h2>
        {!isPublic && (
          <Field label={t("search")}>
            <input value={search} onChange={(e) => setSearch(e.target.value)} />
          </Field>
        )}
        {items.map((item, index) => {
          const product = products.find((p) => p._id === item.productId),
            variants = isPublic
              ? product?.variants
              : product?.commerce?.variants;
          const selectedVariant = variants?.find(
            (v) => v.id === item.variantId,
          );
          return (
            <div key={index} className="ec-panel">
              {selectedVariant?.image && (
                <img
                  src={selectedVariant.image}
                  alt={product?.name || t("variant")}
                  style={{
                    maxHeight: 150,
                    maxWidth: "100%",
                    objectFit: "contain",
                  }}
                />
              )}
              <div className="ec-grid">
                {!isPublic && (
                  <Field label={t("product")}>
                    <select
                      required
                      value={item.productId}
                      onChange={(e) =>
                        changeItem(index, {
                          productId: e.target.value,
                          variantId: "",
                        })
                      }
                    >
                      <option value="">—</option>
                      {!product && item.productId && (
                        <option value={item.productId}>
                          {existing?.items[index]?.name || item.productId}
                        </option>
                      )}
                      {products.map((p) => (
                        <option value={p._id} key={p._id}>
                          {p.name || p.productId}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label={t("variant")}>
                  <select
                    required
                    value={item.variantId}
                    onChange={(e) =>
                      changeItem(index, { variantId: e.target.value })
                    }
                  >
                    <option value="">—</option>
                    {variants
                      ?.filter((v) => v.enabled !== false)
                      .map((v) => (
                        <option
                          disabled={v.available === false}
                          value={v.id}
                          key={v.id}
                        >
                          {Object.values(v.options || {}).join(" / ") || v.sku}
                          {v.available === false ? ` · ${t("soldOut")}` : ""}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label={t("quantity")}>
                  <input
                    required
                    type="number"
                    min="1"
                    max="1000"
                    value={item.quantity}
                    onChange={(e) =>
                      changeItem(index, { quantity: Number(e.target.value) })
                    }
                  />
                </Field>
              </div>
              {!isPublic && can("ecommerce.overridePrice") && (
                <details>
                  <summary>{t("overridePrice")}</summary>
                  <div className="ec-grid">
                    <Field label={t("price")}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.overrideUnitPrice ?? ""}
                        onChange={(e) => {
                          const next = { ...item };
                          delete next.overrideUnitPrice;
                          delete next.overrideReason;
                          setItems(
                            items.map((x, i) =>
                              i === index
                                ? e.target.value === ""
                                  ? next
                                  : {
                                      ...item,
                                      overrideUnitPrice: Number(e.target.value),
                                    }
                                : x,
                            ),
                          );
                        }}
                      />
                    </Field>
                    <Field label={t("reason")}>
                      <input
                        value={item.overrideReason || ""}
                        onChange={(e) =>
                          changeItem(index, { overrideReason: e.target.value })
                        }
                      />
                    </Field>
                  </div>
                </details>
              )}
              {quote?.items[index] && (
                <p className="ec-muted">
                  {t("original")}: {money(quote.items[index].unitPrice)} ·{" "}
                  {t("discount")}: {money(quote.items[index].discount)} ·{" "}
                  {t("total")}: {money(quote.items[index].lineTotal)}
                </p>
              )}
              {!isPublic && items.length > 1 && (
                <button
                  type="button"
                  onClick={() => setItems(items.filter((_, i) => i !== index))}
                >
                  {t("remove")}
                </button>
              )}
            </div>
          );
        })}
        {!isPublic && (
          <button
            type="button"
            onClick={() =>
              setItems([
                ...items,
                { productId: "", variantId: "", quantity: 1 },
              ])
            }
          >
            {t("add")}
          </button>
        )}
      </section>
      <section className="ec-section">
        <h2>{t("customer")}</h2>
        <div className="ec-grid">
          <Field label={t("phone")}>
            <input
              required
              type="tel"
              autoComplete="tel"
              value={customer.phone}
              onChange={(e) =>
                setCustomer({ ...customer, phone: e.target.value })
              }
            />
          </Field>
          <Field label={t("name")}>
            <input
              required
              minLength="2"
              maxLength="120"
              autoComplete="name"
              value={customer.name}
              onChange={(e) =>
                setCustomer({ ...customer, name: e.target.value })
              }
            />
          </Field>
          {!isPublic && (
            <Field label={t("email")}>
              <input
                type="email"
                value={customer.email || ""}
                onChange={(e) =>
                  setCustomer({ ...customer, email: e.target.value })
                }
              />
            </Field>
          )}
        </div>
        {!isPublic && can("ecommerce.customers") && (
          <button type="button" onClick={lookup}>
            {t("search")} · {t("customers")}
          </button>
        )}
      </section>
      <section className="ec-section">
        <h2>{t("shipping")}</h2>
        <div className="ec-grid">
          <Field label={t("wilaya")}>
            <select
              required
              value={delivery.wilayaCode}
              onChange={(e) => changeDelivery("wilayaCode", e.target.value)}
            >
              <option value="">—</option>
              {wilayas.map((w) => (
                <option value={w.code} key={w.code}>
                  {w.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("commune")}>
            <select
              required
              value={delivery.communeCode}
              onChange={(e) => changeDelivery("communeCode", e.target.value)}
            >
              <option value="">—</option>
              {communes.map((c) => (
                <option value={c.code} key={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("deliveryType")}>
            <select
              value={delivery.deliveryType}
              onChange={(e) => changeDelivery("deliveryType", e.target.value)}
            >
              {["home", "stopDesk"].map((type) => (
                <option key={type} value={type}>
                  {t(type)}
                </option>
              ))}
            </select>
          </Field>
          {delivery.deliveryType === "home" ? (
            <Field label={t("address")}>
              <input
                required
                minLength="5"
                maxLength="300"
                autoComplete="street-address"
                value={delivery.address}
                onChange={(e) => changeDelivery("address", e.target.value)}
              />
            </Field>
          ) : (
            <Field label={t("office")}>
              <select
                required
                value={delivery.officeCode}
                onChange={(e) => changeDelivery("officeCode", e.target.value)}
              >
                <option value="">—</option>
                {offices.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.name} · {o.address}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
      </section>
      {!isPublic && (
        <section className="ec-section">
          <Field label={t("notes")}>
            <textarea
              maxLength="3000"
              value={internalNote}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <label className="ec-checkbox">
            <input
              type="checkbox"
              checked={requiresProduction}
              onChange={(e) => setProduction(e.target.checked)}
            />
            {t("requiresProduction")}
          </label>
          {!existing && (
            <details>
              <summary>{t("conversion")}</summary>
              <div className="ec-grid">
                <Field label={t("source")}>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                  >
                    <option value="">—</option>
                    <option value="lead">{t("lead")}</option>
                    <option value="quotation">{t("quotation")}</option>
                  </select>
                </Field>
                <Field label={t("sourceId")}>
                  <input
                    value={sourceId}
                    onChange={(e) => setSourceId(e.target.value)}
                  />
                </Field>
              </div>
            </details>
          )}
        </section>
      )}
      {isPublic && (
        <div style={{ display: "none" }} aria-hidden="true">
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>
      )}
      <Summary quote={quote} />
      <ErrorBox error={error || catalog.error} />
      <div className="ec-toolbar">
        <button type="button" disabled={busy} onClick={review}>
          {t("review")}
        </button>
        <button className="ec-primary" disabled={busy || !quote} type="submit">
          {busy ? t("loading") : isPublic ? t("place") : t("save")}
        </button>
      </div>
    </form>
  );
}
