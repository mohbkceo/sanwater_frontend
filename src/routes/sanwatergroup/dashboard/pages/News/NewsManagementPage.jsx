import { useTranslation } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import useDebouncedValue from '@/hooks/useDebouncedValue';
import ActionMenu from "@/components/dashboard/ActionMenu";
import AdminDialog from "@/components/shared_uis/AdminDialog";
import { ErrorState } from "@/components/dashboard/intelligence/ui";
import { PageHeader } from '@/components/dashboard/AdminUI';
import {
  Archive,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileText,
  Filter,
  LayoutList,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  bulkUpdateNews,
  deleteNewsArticle,
  getAdminNewsArticles,
  updateNewsArticle,
} from "@/services/newsServices";
import { SANWATERGROUPROUTES } from "@/configs/routes/routesConfig";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/configs/permissions";

const STATUS = ["draft", "review", "scheduled", "published", "archived"];
const STATUS_LABEL_KEYS = Object.fromEntries(
  STATUS.map((status) => [status, `admin.news.status_${status}`]),
);
const statusLabel = (status, t) => STATUS_LABEL_KEYS[status] ? t(STATUS_LABEL_KEYS[status]) : status;
const initialFilters = {
  status: "",
  category: "",
  author: "",
  featured: "",
  from: "",
  to: "",
};
const readFilters = params => Object.fromEntries(Object.keys(initialFilters).map(key => [key, params.get(key) || '']));
const formatDate = (date, lang) =>
  date
    ? new Intl.DateTimeFormat(lang, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(date))
    : "—";

export default function NewsManagementPage() {
  const { lang, t } = useTranslation();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const canManage = can(PERMISSIONS.CONTENT.MANAGE);
  const base = SANWATERGROUPROUTES.content.children.news.fullPath;
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const searchInput = params.get('search') || '';
  const search = useDebouncedValue(searchInput.trim());
  const filterKey = JSON.stringify(readFilters(params));
  const filters = useMemo(() => JSON.parse(filterKey), [filterKey]);
  const view = params.get('view') === 'calendar' ? 'calendar' : 'list';
  const monthValue = params.get('month');
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthValue || '') ? new Date(`${monthValue}-01T12:00:00`) : new Date();
  const changeParam = (key, value, replace = false) => setParams(current => {
    const next = new URLSearchParams(current);
    if (key !== 'page') next.delete('page');
    value ? next.set(key, value) : next.delete(key);
    return next;
  }, { replace });
  const setPage = value => changeParam('page', String(typeof value === 'function' ? value(page) : value));
  const setSearchInput = value => changeParam('search', value, true);
  const setView = value => changeParam('view', value === 'list' ? '' : value);
  const setMonth = date => changeParam('month', `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  const setFilters = update => setParams(current => {
    const next = new URLSearchParams(current);
    const values = typeof update === 'function' ? update(readFilters(current)) : update;
    next.delete('page');
    for (const [key, value] of Object.entries(values)) value ? next.set(key, value) : next.delete(key);
    return next;
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [articles, setArticles] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [users, setUsers] = useState([]);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [selected, setSelected] = useState([]);
  const [pendingArchive, setPendingArchive] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await getAdminNewsArticles({
        page,
        limit: view === "calendar" ? 100 : 15,
        search: search || undefined,
        ...Object.fromEntries(
          Object.entries(filters).filter(([, value]) => value !== ""),
        ),
      });
      const payload = result?.data || {};
      setArticles(payload.news || []);
      setCounts(payload.counts || {});
      setTotalPages(payload.totalPages || 1);
      setTotalItems(payload.totalItems || 0);
      setUsers(payload.filters?.authors || []);
      setCategoryOptions(payload.filters?.categories || []);
    } catch (error) {
      setError(error);
    } finally {
      setLoading(false);
    }
  }, [page, search, filters, view]);
  useEffect(() => {
    load();
  }, [load]);
  async function statusChange(article, status) {
    if (busy) return;
    setBusy(true);
    try {
      await updateNewsArticle(article._id, {
        status,
        ...(status === "scheduled" && article.publishedAt
          ? { publishedAt: article.publishedAt }
          : {}),
      });
      toast.success(t("admin.news.status_updated"));
      load();
    } catch (error) {
      toast.error(error?.response?.data?.message || t("admin.news.status_update_failed"));
    } finally { setBusy(false); }
  }
  async function archive() {
    if (busy) return;
    setBusy(true);
    try {
      await updateNewsArticle(pendingArchive._id, { status: "archived" });
      setPendingArchive(null);
      toast.success(t("admin.news.article_archived"));
      load();
    } catch {
      toast.error(t("admin.news.archive_failed"));
    } finally { setBusy(false); }
  }
  async function removeArticle() {
    if (busy) return;
    setBusy(true);
    if (!pendingDelete) { setBusy(false); return; }
    try {
      await deleteNewsArticle(pendingDelete._id);
      setSelected((current) => current.filter((id) => id !== pendingDelete._id));
      setPendingDelete(null);
      toast.success(t("admin.news.article_deleted"));
      load();
    } catch (error) { toast.error(error?.response?.data?.message || t("admin.news.delete_failed")); } finally { setBusy(false); }
  }
  async function bulk(action) {
    if (busy) return;
    setBusy(true);
    if (!selected.length) { setBusy(false); return; }
    try {
      const count = selected.length;
      await bulkUpdateNews(selected, action);
      setSelected([]);
      toast.success(t("admin.news.articles_updated", { count }));
      load();
    } catch {
      toast.error(t("admin.news.bulk_update_failed"));
    } finally { setBusy(false); }
  }

  const allSelected =
    articles.length > 0 &&
    articles.every((article) => selected.includes(article._id));
  return <section className="space-y-5">
    <PageHeader eyebrow={t('design.publishing')} title={t('admin.news.news_management')} action={canManage && <Link className="sw-button sw-button-primary" to={`${base}/create?${params}`}><Plus size={16} aria-hidden="true" />{t('admin.news.new_article')}</Link>} />
    <div className="sw-filter-bar">
      <label className="min-w-[min(100%,240px)] flex-1"><span className="mb-1 block text-xs font-medium">{t('admin.common.search')}</span><input type="search" value={searchInput} onChange={e => setSearchInput(e.target.value)} className="sw-input" placeholder={t('admin.news.search_title_excerpt_content_tags')} /></label>
      <label><span className="mb-1 block text-xs font-medium">{t('admin.common.status')}</span><select className="sw-input" value={filters.status} onChange={e => setFilters(f => ({...f,status:e.target.value}))}><option value="">{t('admin.common.all_statuses')}</option>{STATUS.map(status => <option key={status} value={status}>{statusLabel(status,t)} ({counts[status] || 0})</option>)}</select></label>
      <details className="relative"><summary className="sw-button sw-button-secondary">{t('admin.b2b.more_filters')}</summary><div className="absolute end-0 top-full z-30 mt-2 grid w-72 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <label>{t('admin.news.category')}<select className="sw-input" value={filters.category} onChange={e=>setFilters(f=>({...f,category:e.target.value}))}><option value="">{t('admin.news.all_categories')}</option>{categoryOptions.map(value=><option key={value}>{value}</option>)}</select></label>
        <label>{t('admin.news.all_authors')}<select className="sw-input" value={filters.author} onChange={e=>setFilters(f=>({...f,author:e.target.value}))}><option value="">{t('admin.news.all_authors')}</option>{users.map(user=><option key={user._id} value={user._id}>{user.fullName}</option>)}</select></label>
        <label>{t('admin.news.featured_or_standard')}<select className="sw-input" value={filters.featured} onChange={e=>setFilters(f=>({...f,featured:e.target.value}))}><option value="">{t('admin.common.all')}</option><option value="true">{t('admin.news.featured')}</option><option value="false">{t('admin.news.not_featured')}</option></select></label>
        {['from','to'].map(key=><label key={key}>{t(`commerce.${key}`)}<input type="date" className="sw-input" value={filters[key]} onChange={e=>setFilters(f=>({...f,[key]:e.target.value}))}/></label>)}
      </div></details>
      <button type="button" className="sw-button sw-button-secondary" onClick={()=>setParams(current=>{const next=new URLSearchParams(current); for(const key of ['search','page',...Object.keys(initialFilters)])next.delete(key);return next;})}>{t('admin.news.clear_filters')}</button>
      <div className="flex gap-1">{[['list',LayoutList,'admin.news.list'],['calendar',CalendarDays,'admin.news.calendar']].map(([key,Icon,label])=><button key={key} type="button" aria-pressed={view===key} className={`sw-button ${view===key?'sw-button-primary':'sw-button-secondary'}`} onClick={()=>setView(key)}><Icon size={16} aria-hidden="true"/>{t(label)}</button>)}</div>
    </div>
    {canManage && selected.length>0 && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3"><span>{t('enhance.selected',{count:selected.length})}</span><button className="sw-button sw-button-secondary" disabled={busy} onClick={()=>bulk('publish')}>{t('admin.news.publish')}</button><button className="sw-button sw-button-secondary" disabled={busy} onClick={()=>bulk('archive')}>{t('admin.news.archive')}</button><button className="sw-button sw-button-secondary" disabled={busy} onClick={()=>bulk('unfeature')}>{t('admin.news.not_featured')}</button></div>}
    {error ? <ErrorState retry={load}/> : loading ? <div role="status" aria-label={t('admin.common.loading')} className="grid gap-3">{[1,2,3].map(key=><div key={key} className="h-20 animate-pulse rounded-xl bg-slate-100"/>)}</div> : view==='calendar' ? <CalendarView month={month} setMonth={setMonth} articles={articles} onArticle={article=>canManage&&navigate(`${base}/edit/${article._id}?${params}`)} onEmpty={date=>canManage&&navigate(`${base}/create?${new URLSearchParams({...Object.fromEntries(params),schedule:date})}`)}/> : <div className="rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto"><table className="w-full text-start text-sm"><thead className="bg-slate-50 text-xs text-slate-600"><tr>{canManage&&<th className="p-4"><input type="checkbox" aria-label={t('admin.submissions.select_all')} checked={allSelected} onChange={e=>setSelected(e.target.checked?articles.map(a=>a._id):[])}/></th>}{['enhance.title','admin.common.status','admin.news.category','admin.common.updated','admin.common.actions'].map(key=><th className="p-4 text-start" key={key}>{t(key)}</th>)}</tr></thead><tbody>{articles.length?articles.map(article=><tr key={article._id} className="border-t border-slate-100 hover:bg-slate-50"><td className={canManage?'p-4':'hidden'}>{canManage&&<input type="checkbox" aria-label={article.title} checked={selected.includes(article._id)} onChange={e=>setSelected(current=>e.target.checked?[...current,article._id]:current.filter(id=>id!==article._id))}/>}</td><td className="min-w-56 p-4"><div className="flex items-center gap-3">{article.coverImage&&<img src={article.coverImage} alt="" className="size-12 shrink-0 rounded-lg object-cover"/>}<div><strong className="block text-slate-900">{article.title}</strong><span className="text-xs text-slate-500">{article.authorUser?.fullName||article.author}</span></div></div></td><td className="p-4"><Badge status={article.status}/></td><td className="p-4">{article.category||'—'}</td><td className="whitespace-nowrap p-4 text-xs text-slate-600">{formatDate(article.updatedAt,lang)}</td><td className="p-4"><div className="flex items-center gap-2">{canManage&&<Link className="sw-text-link" aria-label={t('design.editRecord',{name:article.title})} to={`${base}/edit/${article._id}?${params}`}>{t('admin.common.edit')}</Link>}<ActionMenu label={t('design.productActions',{name:article.title})}>{article.status==='published'&&<a href={`/news/${article.slug}`} target="_blank" rel="noreferrer">{t('admin.common.view')}</a>}{canManage&&<><button disabled={busy} onClick={()=>statusChange(article,'published')}>{t('admin.news.publish')}</button><button disabled={busy} onClick={()=>setPendingArchive(article)}>{t('admin.news.archive')}</button><button disabled={busy} className="text-rose-700" onClick={()=>setPendingDelete(article)}>{t('admin.common.delete')}</button></>}</ActionMenu></div></td></tr>):<tr><td colSpan={canManage?6:5} className="p-10 text-center"><p className="font-semibold">{t('admin.news.no_articles_found')}</p><p className="mt-2 text-slate-500">{t('admin.news.create_an_article_or_adjust_the_filters')}</p></td></tr>}</tbody></table></div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-200 p-4 text-sm"><span>{totalItems} {t('admin.news.articles')}</span><div className="flex items-center gap-3"><button className="sw-button sw-button-secondary" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>{t('admin.common.previous')}</button><span>{page} / {Math.max(1,totalPages)}</span><button className="sw-button sw-button-secondary" disabled={page>=totalPages} onClick={()=>setPage(p=>p+1)}>{t('admin.common.next')}</button></div></div>
    </div>}
    {(pendingArchive||pendingDelete)&&<AdminDialog label={t(pendingDelete?'admin.common.delete':'admin.news.archive')} onClose={()=>!busy&&(setPendingArchive(null),setPendingDelete(null))} className="m-auto w-[min(92vw,440px)] p-6"><h2 className="text-lg font-semibold">{(pendingDelete||pendingArchive).title}</h2><p className="mt-3 text-sm text-slate-600">{t(pendingDelete?'admin.news.delete_permanently_notice':'admin.news.will_leave_public_listings_but_remain_recoverable')}</p><div className="mt-6 flex justify-end gap-2"><button className="sw-button sw-button-secondary" disabled={busy} onClick={()=>{setPendingArchive(null);setPendingDelete(null);}}>{t('admin.common.cancel')}</button><button className="sw-button sw-button-primary" disabled={busy} onClick={pendingDelete?removeArticle:archive}>{t(pendingDelete?'admin.common.delete':'admin.news.archive')}</button></div></AdminDialog>}
  </section>;
}

function Badge({ status }) {
  const { t } = useTranslation();
  return (
    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
      {statusLabel(status, t)}
    </span>
  );
}
function CalendarView({ month, setMonth, articles, onArticle, onEmpty }) {
  const { lang } = useTranslation();
  const year = month.getFullYear(),
    index = month.getMonth(),
    first = new Date(year, index, 1),
    days = new Date(year, index + 1, 0).getDate();
  const cells = [
    ...Array(first.getDay()).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  return (
    <section className="mt-5 rounded-[26px] border border-blue-100 bg-white p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => setMonth(new Date(year, index - 1, 1))}
          className="rounded-xl border p-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h2 className="text-lg font-bold">
          {month.toLocaleDateString(lang, {
            month: "long",
            year: "numeric",
          })}
        </h2>
        <button
          onClick={() => setMonth(new Date(year, index + 1, 1))}
          className="rounded-xl border p-2"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-400">
        {Array.from({ length: 7 }, (_, day) => day).map((day) => (
          <div key={day} className="p-2">
            {new Intl.DateTimeFormat(lang, { weekday: "short" }).format(new Date(2024, 0, 7 + day))}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, cell) => {
          const date = day ? new Date(year, index, day) : null;
          const items = date
            ? articles.filter((article) => {
                const when = article.publishedAt
                  ? new Date(article.publishedAt)
                  : null;
                return (
                  when &&
                  when.getFullYear() === year &&
                  when.getMonth() === index &&
                  when.getDate() === day
                );
              })
            : [];
          const iso = date
            ? `${year}-${String(index + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
            : "";
          return (
            <div
              key={cell}
              onClick={() => day && !items.length && onEmpty(iso)}
              className={`min-h-28 rounded-xl border p-2 ${day ? "cursor-pointer bg-slate-50" : "border-transparent"}`}
            >
              {day && <span className="text-xs font-bold">{day}</span>}
              {items.map((article) => (
                <button
                  key={article._id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onArticle(article);
                  }}
                  className={`mt-1 block w-full truncate rounded-lg px-2 py-1 text-start text-[10px] font-bold ${article.status === "published" ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"}`}
                >
                  {article.publishedAt
                    ? new Date(article.publishedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : ""}{" "}
                  {article.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
