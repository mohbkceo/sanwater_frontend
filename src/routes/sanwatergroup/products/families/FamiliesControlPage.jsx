import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";
import { SANWATERGROUPROUTES as routes } from "@/configs/routes/routesConfig";
import AdminDialog from "@/components/shared_uis/AdminDialog";
import {
  Action,
  Field,
  Input,
  Select,
} from "@/components/products/admin/EditorControls";
import * as groups from "@/services/products/familyServices";
import {
  bulkUpdateProducts,
  getProducts,
} from "@/services/products/productServices";
import { uploadImage } from "@/services/contents/imageHandler";

function ProductPicker({ selected, setSelected }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      getProducts({
        isAdmin: true,
        search,
        page,
        limit: 10,
        sortBy: "name",
        sortOrder: "asc",
      })
        .then((response) => {
          if (active) setData(response.data);
        })
        .catch(() => {
          if (active) toast.error(t("catalog.failed"));
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [page, search, t]);
  return (
    <>
      <Input
        type="search"
        placeholder={t("nav.search_placeholder")}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      {data?.products.map((p) => (
        <label
          key={p._id}
          className="flex items-center gap-3 border-b border-slate-100 py-2"
        >
          <input
            type="checkbox"
            checked={selected.has(p._id)}
            disabled={selected.size >= 50 && !selected.has(p._id)}
            onChange={(e) => {
              const next = new Map(selected);
              if (e.target.checked)
                next.set(p._id, {
                  serialNumber: p.serialNumber,
                  catalogRevision: p.catalogRevision || 0,
                });
              else next.delete(p._id);
              setSelected(next);
            }}
          />
          <span>
            {p.name} · {p.productId}
            <small className="block text-slate-500">
              {[p.family?.name, p.subFamily?.name]
                .filter(Boolean)
                .join(" / ") || t("groups.unassigned")}
            </small>
          </span>
        </label>
      ))}
      {!data?.products.length && (
        <p>{t(data ? "admin.common.no_results" : "admin.common.loading")}</p>
      )}
      <div className="flex items-center justify-between">
        <Action disabled={page <= 1} onClick={() => setPage(page - 1)}>
          {t("admin.common.previous")}
        </Action>
        {selected.size} / 50
        <Action disabled={!data?.hasMore} onClick={() => setPage(page + 1)}>
          {t("admin.common.next")}
        </Action>
      </div>
    </>
  );
}

function GroupDialog({ action, item, parent, families, close, refresh }) {
  const { t } = useTranslation();
  const [name, setName] = useState(action === "rename" ? item.name : "");
  const [image, setImage] = useState(action === "image" ? item.image : null);
  const [family, setFamily] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(new Map());
  const title = t("groups." + action) + (item ? " · " + item.name : "");
  async function upload(file) {
    if (!file) return;
    setBusy(true);
    try {
      setImage(
        (await uploadImage(file, { folder: "catalog-families" })).data.path,
      );
    } catch {
      toast.error(t("admin.families.image_upload_failed"));
    } finally {
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const update = parent ? groups.updateSubFamily : groups.updateFamily;
      if (action === "create")
        await groups.createFamily({ name: name.trim(), image });
      if (action === "child")
        await groups.createSubFamily(item._id, { name: name.trim(), image });
      if (action === "rename") await update(item._id, { name: name.trim() });
      if (action === "image") await update(item._id, { image });
      if (action === "move") await update(item._id, { family });
      if (action === "delete")
        await (parent ? groups.deleteSubFamily : groups.deleteFamily)(item._id);
      if (action === "add") {
        const response = await bulkUpdateProducts(
          [...selected.values()],
          parent
            ? { subFamily: item._id }
            : { family: item._id, subFamily: null },
        );
        if (response.data.failed)
          toast.error(t("catalog.partial") + " · " + response.data.failed);
      }
      close();
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || t("catalog.failed"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AdminDialog
      label={title}
      focusFirstField
      onClose={() => !busy && close()}
      className="m-auto max-h-[90dvh] w-[94%] max-w-lg rounded-xl p-5"
    >
      <form onSubmit={submit} className="sw-dialog-body space-y-4 text-sm">
        <h2 className="text-lg font-semibold">{title}</h2>
        {["rename", "create", "child"].includes(action) && (
          <Field label={t("admin.common.name")}>
            <Input
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
        )}
        {["image", "create", "child"].includes(action) && (
          <>
            {image && (
              <div className="flex items-center gap-3">
                <img
                  className="size-20 rounded object-cover"
                  src={image}
                  alt=""
                />
                <Action onClick={() => setImage(null)}>
                  {t("groups.remove")}
                </Action>
              </div>
            )}
            <Field label={t("groups.image")}>
              <Input
                type="file"
                disabled={busy}
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => upload(e.target.files[0])}
              />
            </Field>
          </>
        )}
        {action === "move" && (
          <Select
            required
            value={family}
            aria-label={title}
            onChange={(e) => setFamily(e.target.value)}
          >
            <option value="">—</option>
            {families
              .filter((f) => f._id !== parent._id)
              .map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name}
                </option>
              ))}
          </Select>
        )}
        {action === "delete" && (
          <p>
            {t(parent ? "groups.childWarning" : "groups.warning", {
              count: item.productCount,
              subs: item.subFamilyCount,
            })}
          </p>
        )}
        {action === "add" && (
          <ProductPicker selected={selected} setSelected={setSelected} />
        )}
        <div className="flex justify-end gap-2">
          <Action disabled={busy} onClick={close}>
            {t("admin.common.cancel")}
          </Action>
          <Action
            type="submit"
            disabled={busy || (action === "add" && !selected.size)}
            danger={action === "delete"}
            primary={action !== "delete"}
          >
            {t(action === "delete" ? "groups.delete" : "admin.common.save")}
          </Action>
        </div>
      </form>
    </AdminDialog>
  );
}

export default function FamiliesControlPage() {
  const { t } = useTranslation();
  const { can } = usePermissions();
  const manage = can(PERMISSIONS.PRODUCTS.MANAGE);
  const [data, setData] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [filter, setFilter] = useState("");
  const queryText = filter.trim().toLocaleLowerCase();
  const matches = (item) => item.name.toLocaleLowerCase().includes(queryText);
  const [dialog, setDialog] = useState(null);
  const [failed, setFailed] = useState(false);
  function refresh() {
    groups
      .getFamilies({ isAdmin: true })
      .then((response) => {
        setFailed(false);
        setData(response.data);
      })
      .catch(() => setFailed(true));
  }
  useEffect(refresh, []);
  function row(item, parent) {
    const matchingChild = queryText && item.subFamilies?.some(matches);
    if (queryText && !parent && !matches(item) && !matchingChild) return null;
    const open = expanded[item._id] ?? Boolean(matchingChild);
    const query = new URLSearchParams({
      family: parent?.slug || item.slug || "_none",
      ...(parent ? { subFamily: item.slug } : {}),
    });
    const to = routes.products.list.fullPath + "?" + query;
    return (
      <div key={item._id} className="border-t border-slate-100">
        <div
          className={
            "flex items-center gap-2 p-2 text-sm " +
            (parent ? "bg-slate-50 ps-9" : "")
          }
        >
          {item.slug && !parent && (
            <button
              className="p-2"
              aria-label={item.name}
              aria-expanded={!!open}
              onClick={() => setExpanded({ ...expanded, [item._id]: !open })}
            >
              {open ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight className="rtl:rotate-180" size={16} />
              )}
            </button>
          )}
          {item.image && (
            <img
              className="size-9 rounded object-cover"
              alt=""
              src={item.image}
            />
          )}
          <Link
            className="min-w-0 flex-1 break-words font-medium hover:underline"
            to={to}
          >
            {item.name}
          </Link>
          <span className="text-slate-500">
            {item.productCount} {t("products.results_label")}
          </span>
          {manage && item.slug && (
            <select
              aria-label={item.name + " · " + t("admin.common.actions")}
              className="h-10 w-14 cursor-pointer rounded border border-slate-200 bg-white px-2"
              value=""
              onChange={(e) =>
                setDialog({ action: e.target.value, item, parent })
              }
            >
              <option disabled value="">
                •••
              </option>
              {[
                "rename",
                parent ? "move" : "child",
                "add",
                "image",
                "delete",
              ].map((a) => (
                <option key={a} value={a}>
                  {t("groups." + a)}
                </option>
              ))}
            </select>
          )}
          <Link className="hidden p-2 text-blue-700 sm:block" to={to}>
            {t("groups.view")}
          </Link>
        </div>
        {open && item.subFamilies.map((child) => row(child, item))}
        {open && manage && (
          <button
            className="min-h-10 ps-10 text-sm text-blue-700"
            onClick={() => setDialog({ action: "child", item })}
          >
            + {t("groups.child")}
          </button>
        )}
      </div>
    );
  }
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t("groups.title")}</h1>
        {manage && (
          <Action primary onClick={() => setDialog({ action: "create" })}>
            + {t("groups.create")}
          </Action>
        )}
      </div>
      <Input
        type="search"
        className="mb-3"
        value={filter}
        aria-label={t("admin.common.search")}
        placeholder={t("admin.common.search")}
        onChange={(e) => {
          setFilter(e.target.value);
          setExpanded({});
        }}
      />
      {failed && <Action onClick={refresh}>{t("admin.common.refresh")}</Action>}
      {data && (
        <div className="rounded-xl border border-slate-200 bg-white">
          {row({
            _id: "none",
            name: t("groups.unassigned"),
            productCount: data.unassigned,
          })}
          {data.families.map((f) => row(f))}
        </div>
      )}
      {dialog && (
        <GroupDialog
          {...dialog}
          families={data.families}
          close={() => setDialog(null)}
          refresh={refresh}
        />
      )}
    </section>
  );
}
