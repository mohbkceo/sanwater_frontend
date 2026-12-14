import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Boxes, Package } from 'lucide-react';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/configs/permissions';
import { SANWATERGROUPROUTES as routes } from '@/configs/routes/routesConfig';
import { useRemote } from '@/components/ecommerce/shared';
import { Badge, Banner, EmptyState, IndexTabs, Ltr, Page, SearchField, SkeletonRows, StatTile, useFormat, useOps } from '@/components/admin/ui';

const LOW_STOCK = 5;
const level = (v) => (!v.trackStock ? 'untracked' : v.quantity <= 0 ? 'out' : v.quantity <= LOW_STOCK ? 'low' : 'ok');
const TONE = { ok: 'success', low: 'warning', out: 'critical', untracked: 'neutral' };

/**
 * Inventory is a view of Products: the same variants, SKUs and quantities the
 * product editor manages. Stock changes stay in the editor so every
 * adjustment keeps its audit trail and reservation checks.
 */
export default function InventoryView() {
  const { t } = useOps();
  const f = useFormat();
  const { can } = usePermissions();
  const [params, setParams] = useSearchParams();
  const input = params.get('search') || '';
  const search = useDebouncedValue(input.trim());
  const filter = ['low', 'out', 'untracked'].includes(params.get('stock')) ? params.get('stock') : 'all';
  const { data, error, loading, reload } = useRemote(`/catalog?commerce=true&limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`);
  const rows = useMemo(() => (data?.products || [])
    .filter((p) => ['ecommerce', 'both'].includes(p.salesMode) && p.commerce?.variants?.length)
    .flatMap((p) => p.commerce.variants.filter((v) => v.enabled !== false).map((v) => ({ product: p, variant: v, level: level(v) }))), [data]);
  const counts = rows.reduce((acc, row) => ({ ...acc, [row.level]: (acc[row.level] || 0) + 1 }), {});
  const visible = filter === 'all' ? rows : rows.filter((row) => row.level === filter);
  const set = (changes, replace = false) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(changes)) { if (value) next.set(key, value); else next.delete(key); }
    return next;
  }, { replace });
  const editLink = (p) => `${routes.products.edit.fullPath}?serialNumber=${encodeURIComponent(p.serialNumber)}&isEcommerce=true&view=inventory`;

  return (
    <Page width="wide" title={t('navInventory')} subtitle={t('inventorySubtitle')}
      secondaryActions={<Link className="sw-btn" to={`${routes.products.list.fullPath}?isEcommerce=true`}>{t('navProducts')}</Link>}>
      <div className="sw-stats">
        <StatTile label={t('invTracked')} value={f.number(rows.length - (counts.untracked || 0))} hint={t('invVariants')} />
        <StatTile label={t('invLow')} value={f.number(counts.low || 0)} hint={t('invLowHint', { count: LOW_STOCK })} onClick={() => set({ stock: 'low' })} />
        <StatTile label={t('invOut')} value={f.number(counts.out || 0)} onClick={() => set({ stock: 'out' })} />
        <StatTile label={t('invUntracked')} value={f.number(counts.untracked || 0)} hint={t('invUntrackedHint')} onClick={() => set({ stock: 'untracked' })} />
      </div>
      <div className="sw-card">
        <IndexTabs label={t('navInventory')} value={filter} onChange={(key) => set({ stock: key === 'all' ? '' : key })}
          items={[['all', rows.length], ['low', counts.low || 0], ['out', counts.out || 0], ['untracked', counts.untracked || 0]].map(([key, count]) => ({ key, count, label: t(`inv_tab_${key}`) }))} />
        <div className="sw-toolbar"><SearchField value={input} onChange={(value) => set({ search: value }, true)} placeholder={t('invSearch')} /></div>
        {error && <div className="p-3"><Banner tone="critical" title={error} action={<button type="button" className="sw-btn sw-btn-sm" onClick={reload}>{t('retry')}</button>} /></div>}
        <div className="sw-table-scroll">
          <table className="sw-table sw-table-stack">
            <thead><tr><th>{t('product')}</th><th>{t('variant')}</th><th>{t('sku')}</th><th className="sw-col-num">{t('invAvailable')}</th><th>{t('colStatus')}</th><th className="sw-col-actions"><span className="sr-only">{t('actions')}</span></th></tr></thead>
            <tbody>
              {loading && !rows.length ? <SkeletonRows rows={6} columns={6} /> : visible.map(({ product, variant, level: state }) => (
                <tr key={`${product._id}:${variant.id}`}>
                  <td className="sw-primary-cell">
                    <span className="flex items-center gap-2">
                      {variant.image || product.gallery?.[0] ? <img src={variant.image || product.gallery[0]} alt="" className="sw-thumb !h-8 !w-8" /> : <span className="sw-thumb !h-8 !w-8"><Package size={14} aria-hidden="true" /></span>}
                      <span className="sw-name">{product.name || product.productId}</span>
                    </span>
                  </td>
                  <td data-label={t('variant')}>{Object.values(variant.options || {}).join(' / ') || t('invDefault')}</td>
                  <td data-label={t('sku')}><Ltr>{variant.sku}</Ltr></td>
                  <td data-label={t('invAvailable')} className="sw-col-num font-semibold">{variant.trackStock ? f.number(variant.quantity) : '—'}</td>
                  <td data-label={t('colStatus')}><Badge tone={TONE[state]}>{t(`inv_state_${state}`)}</Badge></td>
                  <td className="sw-col-actions">{can(PERMISSIONS.PRODUCTS.MANAGE) && <Link className="sw-btn sw-btn-sm" to={editLink(product)}>{t('invEdit')}</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && !error && visible.length === 0 && <EmptyState icon={Boxes} title={t('invEmpty')} description={t('invEmptyHint')} />}
        {data?.count > 100 && <p className="sw-sub px-3 py-2">{t('invLimited')}</p>}
      </div>
    </Page>
  );
}
