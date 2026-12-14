import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BriefcaseBusiness, CheckCircle2, ExternalLink, MapPin } from 'lucide-react';
import MainLayout from '@/layouts/MainLayout';
import { contentAPI } from '@/services/baseAPIs';
import { useReport } from '@/components/dashboard/intelligence/useReport';
import { useTranslation } from '@/lib/i18n';
import { trackCustomEvent } from '@/services/analytics/analytics';
import { applicationHost, externalApplicationUrl, externalLinkProps } from '@/lib/applicationUrl';

export default function JobApplicationPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const report = useReport(async signal => {
    try { return { job: (await contentAPI.get(`/hiring/${encodeURIComponent(id)}`, { signal })).data.data }; }
    catch (error) { const status = error.response?.status; if ([400,404,410].includes(status)) return { unavailable: true, closed: status===410 }; throw error; }
  }, id);
  const [fields, setFields] = useState({ fullName:'',email:'',phone:'',message:'' });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('');
  const locked = useRef(false);
  const job = report.data?.job;
  const externalUrl = externalApplicationUrl(job);
  async function submit(event) {
    event.preventDefault();
    if (locked.current || state==='success' || job?.status!=='published') return;
    const invalid = {};
    if (fields.fullName.trim().length<2) invalid.fullName=t('admin.profile.full_name_required');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) invalid.email=t('email_subscribe.invalid_email');
    setErrors(invalid); if (Object.keys(invalid).length) return;
    locked.current=true; setState('sending');
    try { await contentAPI.post(`/hiring/${encodeURIComponent(id)}/applications`, {...fields,fullName:fields.fullName.trim(),email:fields.email.trim()}); setState('success'); }
    catch (error) { const status=error.response?.status; setState(status===404||status===410?'closed':'error'); }
    finally { locked.current=false; }
  }
  return <MainLayout><main className="mx-auto max-w-4xl px-4 py-8 text-slate-800 sm:px-6 sm:py-12">
    <Link to="/hiring" className="inline-flex min-h-11 items-center text-sm font-semibold text-blue-700">{t('enhance.backCareers')}</Link>
    <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-blue-700">{t('enhance.careers')}</p>
    {report.loading ? <div role="status" className="mt-5 h-52 animate-pulse rounded-xl bg-slate-100">{t('admin.common.loading')}</div> : report.error ? <div role="alert" className="mt-5 rounded-xl border border-rose-200 p-5"><p>{t('enhance.jobMissing')}</p><button className="mt-3 min-h-11 font-semibold text-blue-700" onClick={report.retry}>{t('admin.common.refresh')}</button></div> : report.data?.unavailable ? <h1 className="mt-4 text-2xl font-semibold">{t(report.data.closed?'enhance.jobClosed':'enhance.jobMissing')}</h1> : job && <>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">{job.title}</h1><div className="mt-4 flex flex-wrap gap-5 text-sm text-slate-600"><span className="inline-flex items-center gap-2"><MapPin size={16} aria-hidden="true"/>{job.location}</span><span className="inline-flex items-center gap-2"><BriefcaseBusiness size={16} aria-hidden="true"/>{job.type}</span></div>
      <p className="mt-6 whitespace-pre-wrap leading-7">{job.description}</p>
      {!!job.requirements?.length && <details className="mt-5 rounded-xl border border-slate-200 p-4"><summary className="min-h-8 cursor-pointer font-semibold">{t('enhance.requirements')}</summary><ul className="mt-3 list-inside list-disc space-y-2">{job.requirements.map((value,index)=><li key={index}>{value}</li>)}</ul></details>}
      {state==='success' ? <div role="status" className="mt-8 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900"><CheckCircle2 aria-hidden="true"/>{t('enhance.applicationSent')}</div> : state==='closed'||job.status!=='published' ? <p role="alert" className="mt-8 rounded-xl bg-slate-100 p-6">{t('enhance.jobClosed')}</p> : externalUrl ? <section aria-labelledby="external-apply-title" className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <h2 id="external-apply-title" className="text-xl font-semibold">{t('enhance.applyFor')}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{t('enhance.externalApplyText',{host:applicationHost(externalUrl)})}</p>
        <a href={externalUrl} {...externalLinkProps} onClick={()=>trackCustomEvent('job_apply_clicked',{hiring_id:id})} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:w-auto">{t('enhance.applyFor')}<ExternalLink size={16} aria-hidden="true"/><span className="sr-only">{t('enhance.opensNewTab')}</span></a>
      </section> : <form onSubmit={submit} noValidate className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><h2 className="mb-5 text-xl font-semibold">{t('enhance.applyFor')}</h2><fieldset disabled={state==='sending'} className="grid gap-5 sm:grid-cols-2">
        {[['fullName','admin.common.name','text',120],['email','admin.common.email','email',254],['phone','admin.common.phone','tel',30]].map(([name,label,type,max])=><label key={name} className="block text-sm font-medium">{t(label)}<input name={name} type={type} autoComplete={name==='fullName'?'name':name} required={name!=='phone'} maxLength={max} value={fields[name]} aria-invalid={!!errors[name]} aria-describedby={errors[name]?`${name}-error`:undefined} onChange={event=>{setFields(value=>({...value,[name]:event.target.value}));setErrors(value=>({...value,[name]:''}));}} className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 focus-visible:outline-2 focus-visible:outline-blue-600"/>{errors[name]&&<span id={`${name}-error`} className="mt-1 block text-xs text-rose-700">{errors[name]}</span>}</label>)}
        <label className="block text-sm font-medium sm:col-span-2">{t('enhance.introduction')}<textarea maxLength={3000} rows={4} value={fields.message} onChange={event=>setFields(value=>({...value,message:event.target.value}))} className="mt-2 w-full rounded-lg border border-slate-300 p-3 focus-visible:outline-2 focus-visible:outline-blue-600"/></label>
        {state==='error'&&<p role="alert" className="text-sm text-rose-700 sm:col-span-2">{t('enhance.applicationError')}</p>}
        <button type="submit" onClick={()=>trackCustomEvent('job_apply_clicked',{hiring_id:id})} className="min-h-11 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white disabled:opacity-50 sm:justify-self-start">{t(state==='sending'?'enhance.sending':'enhance.submitApplication')}</button>
      </fieldset></form>}
    </>}
  </main></MainLayout>;
}
