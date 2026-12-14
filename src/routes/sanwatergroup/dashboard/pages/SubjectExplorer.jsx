import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageHeader } from '@/components/dashboard/AdminUI';
import { ErrorState, LoadingState } from '@/components/dashboard/intelligence/ui';
import { useReport } from '@/components/dashboard/intelligence/useReport';
import { fetchExplorer } from '@/services/analytics/analytics';
import { SANWATERGROUPROUTES as routes } from '@/configs/routes/routesConfig';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/configs/permissions';
import { useTranslation } from '@/lib/i18n';
import { useIntelligenceCopy } from '@/lib/intelligenceCopy';
import useDebouncedValue from '@/hooks/useDebouncedValue';

const permissions = {product:PERMISSIONS.ANALYTICS.PRODUCTS,product_family:PERMISSIONS.ANALYTICS.PRODUCTS,lead:PERMISSIONS.ANALYTICS.SALES,quotation:PERMISSIONS.ANALYTICS.SALES,hiring_position:PERMISSIONS.ANALYTICS.HIRING,application:PERMISSIONS.ANALYTICS.HIRING,article:PERMISSIONS.ANALYTICS.CONTENT,campaign:PERMISSIONS.ANALYTICS.MARKETING,admin_user:PERMISSIONS.LOGS.VIEW};
const states = {product:['draft','published','archived'],product_family:['true','false'],lead:['new','contacted','qualified','quote_sent','won','lost','archived'],quotation:['submitted','under_review','quoted','negotiation','approved','rejected','closed'],hiring_position:['published','draft','closed'],application:['applied','screening','shortlisted','interview','offer','hired','rejected','withdrawn'],article:['draft','review','scheduled','published','archived']};
export default function SubjectExplorer(){
  const {t,lang}=useTranslation();const tx=useIntelligenceCopy();const {can}=usePermissions();
  const [params,setParams]=useSearchParams();const location=useLocation();const navigate=useNavigate();
  const allowed=Object.keys(permissions).filter(type=>can(permissions[type]));
  const type=params.get('type')||allowed[0]||'';const authorized=allowed.includes(type);
  const search=params.get('search')||'';const debounced=useDebouncedValue(search.trim());const status=params.get('status')||'';const page=Math.max(1,parseInt(params.get('page'),10)||1);
  const update=(key,value)=>setParams(current=>{const next=new URLSearchParams(current);if(key!=='page')next.delete('page');if(key==='type')next.delete('status');value?next.set(key,value):next.delete(key);return next;},{replace:key==='search'});
  const report=useReport(signal=>fetchExplorer({type,search:debounced,status,page},signal),authorized?JSON.stringify([type,debounced,status,page]):null);
  const date=value=>value?new Intl.DateTimeFormat(lang,{dateStyle:'medium'}).format(new Date(value)):'—';
  const number=value=>value==null?'—':new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(value);
  const columns={
    product:[['admin.products.product_name',row=>row.name],['admin.products.sku_product_id',row=>row.productId||row.serialNumber],['admin.products.family',row=>row.family?.name],['admin.common.status',row=>tx(row.status)]],
    product_family:[['admin.common.name',row=>row.name],['commerce.reference',row=>row.slug],['admin.common.status',row=>t(row.isActive?'admin.products.visible':'admin.products.hidden')]],
    lead:[['admin.common.name',row=>row.fullName],['admin.leads.product',row=>row.productName],['admin.common.status',row=>tx(row.status)],['admin.common.date',row=>date(row.createdAt)]],
    quotation:[['commerce.customer',row=>row.requester?.fullName||row._id],['admin.common.status',row=>tx(row.status)],['commerce.amount',row=>row.pricing?.total==null?'—':new Intl.NumberFormat(lang,{style:'currency',currency:'DZD'}).format(row.pricing.total)],['admin.common.date',row=>date(row.createdAt)]],
    hiring_position:[['admin.common.title',row=>row.title],['commerce.type',row=>row.type],['admin.common.status',row=>tx(row.status)],['admin.common.date',row=>date(row.publishDate||row.createdAt)]],
    application:[['admin.common.name',row=>row.candidate?.fullName],['enhance.hiring_position',row=>row.hiringId?.title],['admin.common.status',row=>tx(row.stage)],['admin.common.date',row=>date(row.createdAt)]],
    article:[['admin.news.title',row=>row.title],['admin.news.category',row=>row.category],['admin.common.status',row=>tx(row.status)],['admin.common.updated',row=>date(row.updatedAt)]],
    campaign:[['admin.common.name',row=>row.title],['enhance.count',row=>number(row.sessions)]],
    admin_user:[['admin.common.name',row=>row.fullName],['admin.users.role',row=>tx(row.role)],['admin.common.date',row=>date(row.createdAt)]],
  }[type]||[];
  function open(row){
    const query=new URLSearchParams();for(const key of ['from','to'])if(params.has(key))query.set(key,params.get(key));
    query.set('returnTo',location.pathname+location.search);
    navigate(`${routes.subjects.fullPath}/${encodeURIComponent(type)}/${encodeURIComponent(row._id)}?${query}`);
  }
  return <section className="space-y-5"><PageHeader title={t('enhance.explorer')} badge={report.data&&t('enhance.results',{count:report.data.total})}/>
    {!allowed.length?<p className="sw-surface">{t('enhance.noTypes')}</p>:<><div className="sw-filter-bar"><label className="min-w-44"><span className="mb-1 block text-xs font-medium">{t('enhance.entityType')}</span><select className="sw-input" value={authorized?type:''} onChange={event=>update('type',event.target.value)}>{!authorized&&<option value="">{t('admin.common.permission_denied')}</option>}{allowed.map(value=><option key={value} value={value}>{t(`enhance.${value}`)}</option>)}</select></label><label className="min-w-[min(100%,240px)] flex-1"><span className="mb-1 block text-xs font-medium">{t('admin.common.search')}</span><span className="relative block"><Search className="absolute start-3 top-3.5 size-4 text-slate-500" aria-hidden="true"/><input type="search" value={search} onChange={event=>update('search',event.target.value)} className="sw-input ps-9"/></span></label>{states[type]&&<label><span className="mb-1 block text-xs font-medium">{t('admin.common.status')}</span><select className="sw-input" value={status} onChange={event=>update('status',event.target.value)}><option value="">{t('admin.common.all_statuses')}</option>{states[type].map(value=><option key={value} value={value}>{value==='true'?t('admin.products.visible'):value==='false'?t('admin.products.hidden'):tx(value)}</option>)}</select></label>}<button className="sw-button sw-button-secondary" onClick={()=>setParams({type})}>{t('enhance.clearFilters')}</button></div>
    {!authorized?<p role="alert" className="sw-surface">{t('admin.common.permission_denied')}</p>:report.loading||search.trim()!==debounced?<LoadingState/>:report.error?<ErrorState retry={report.retry}/>:<div className="rounded-xl border border-slate-200 bg-white"><div className="overflow-x-auto"><table className="w-full text-start text-sm"><thead className="bg-slate-50"><tr>{columns.map(([label])=><th key={label} className="p-4 text-start text-xs text-slate-600">{t(label)}</th>)}<th className="p-4 text-start text-xs text-slate-600">{t('admin.common.actions')}</th></tr></thead><tbody>{report.data?.rows?.length?report.data.rows.map(row=><tr key={row._id} className="border-t border-slate-100 hover:bg-slate-50">{columns.map(([label,render],index)=><td key={label} className={`p-4 ${index===0?'font-semibold text-slate-900':'text-slate-600'}`}>{render(row)??'—'}</td>)}<td className="p-4"><button className="sw-text-link" onClick={()=>open(row)}>{t('enhance.openDetails')}</button></td></tr>):<tr><td colSpan={columns.length+1} className="p-10 text-center text-slate-600">{t('enhance.noEntities')}</td></tr>}</tbody></table></div><nav className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4" aria-label={t('commerce.page')}><span className="text-sm text-slate-600">{t('admin.common.page_of',{page,total:Math.max(1,Math.ceil((report.data?.total||0)/20))})}</span><div className="flex gap-2"><button className="sw-button sw-button-secondary" disabled={page<=1} onClick={()=>update('page',String(page-1))}>{t('admin.common.previous')}</button><button className="sw-button sw-button-secondary" disabled={page*20>=(report.data?.total||0)} onClick={()=>update('page',String(page+1))}>{t('admin.common.next')}</button></div></nav></div>}</>}
  </section>;
}
