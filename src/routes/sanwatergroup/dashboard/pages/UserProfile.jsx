import { useRef, useState } from 'react';
import { useBeforeUnload } from 'react-router-dom';
import { Eye, EyeOff, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { getUserProfile, updateBasicInfo, changePassword } from '@/services/user/userServices';
import { useReport } from '@/components/dashboard/intelligence/useReport';
import { ErrorState, LoadingState } from '@/components/dashboard/intelligence/ui';
import { PageHeader } from '@/components/dashboard/AdminUI';
import { useTranslation } from '@/lib/i18n';
import useAdminNavigationGuard from '@/hooks/useAdminNavigationGuard';

export default function UserProfile() {
  const { t }=useTranslation();
  const report=useReport(()=>getUserProfile().then(result=>result.data),'profile');
  return <section className="max-w-4xl"><PageHeader title={t('admin.profile.my_profile')} />
    {report.loading&&!report.data?<LoadingState/>:report.error?<ErrorState retry={report.retry}/>:report.data&&<ProfileEditor initial={report.data}/>}
  </section>;
}
function ProfileEditor({initial}) {
  const {t}=useTranslation();
  const normalized = value=>({fullName:value.fullName||'',phone:value.phone||'',profileImage:value.profileImage||''});
  const [baseline,setBaseline]=useState(()=>normalized(initial.basicInfo));
  const [fields,setFields]=useState(baseline);
  const [password,setPassword]=useState({oldPassword:'',newPassword:'',confirmPassword:''});
  const [errors,setErrors]=useState({});
  const [busy,setBusy]=useState('');
  const [failure,setFailure]=useState('');
  const lock=useRef(false);
  const [imageFailed,setImageFailed]=useState(false);
  const dirty=Object.keys(fields).some(key=>fields[key].trim()!==baseline[key]);
  const unsaved=dirty||Object.values(password).some(Boolean);
  useAdminNavigationGuard(unsaved,t('design.leaveUnsaved'));
  useBeforeUnload(event=>{if(unsaved){event.preventDefault();event.returnValue='';}});
  async function saveProfile(event) {
    event.preventDefault();if(lock.current)return;
    const invalid={};
    if(fields.fullName.trim().length<2)invalid.fullName=t('admin.profile.full_name_required');
    if(fields.profileImage.trim()) {try{if(!['http:','https:'].includes(new URL(fields.profileImage,window.location.origin).protocol))throw new Error();}catch{invalid.profileImage=t('enhance.invalidImage');}}
    setErrors(invalid);if(Object.keys(invalid).length)return;
    const changed=Object.fromEntries(Object.entries(fields).filter(([key,value])=>value.trim()!==baseline[key]).map(([key,value])=>[key,value.trim()]));
    if(!Object.keys(changed).length)return;
    lock.current=true;setBusy('profile');setFailure('');
    try{const result=await updateBasicInfo({fullName:fields.fullName.trim(),...changed});const next=normalized(result.data||{...baseline,...changed});setBaseline(next);setFields(next);toast.success(t('admin.profile.profile_updated_successfully'));}
    catch(error){setFailure(error.response?.data?.message||t('admin.profile.failed_to_update_profile'));}
    finally{lock.current=false;setBusy('');}
  }
  async function savePassword(event){
    event.preventDefault();if(lock.current)return;
    const invalid={};
    if(!password.oldPassword)invalid.oldPassword=t('admin.profile.current_password_required');
    if(password.newPassword.length<8)invalid.newPassword=t('admin.profile.password_too_short');
    if(password.newPassword!==password.confirmPassword)invalid.confirmPassword=t('admin.profile.passwords_do_not_match');
    setErrors(invalid);if(Object.keys(invalid).length)return;
    lock.current=true;setBusy('password');setFailure('');
    try{await changePassword(password);setPassword({oldPassword:'',newPassword:'',confirmPassword:''});toast.success(t('admin.profile.password_changed_successfully'));}
    catch(error){setFailure(error.response?.data?.message||t('admin.profile.failed_to_change_password'));}
    finally{lock.current=false;setBusy('');}
  }
  const update=(name,value)=>{setFields(current=>({...current,[name]:value}));setErrors(current=>({...current,[name]:''}));if(name==='profileImage')setImageFailed(false);};
  return <div className="space-y-6">
    <div className="flex items-center gap-4 border-b border-slate-200 pb-6">{fields.profileImage&&!imageFailed?<img src={fields.profileImage} onError={()=>setImageFailed(true)} alt="" className="size-16 rounded-full border border-slate-200 object-cover"/>:<span className="grid size-16 place-items-center rounded-full bg-blue-50 text-blue-700"><UserRound size={28} aria-hidden="true"/></span>}<div><h2 className="text-lg font-semibold">{baseline.fullName}</h2><p className="mt-1 text-sm text-slate-600">{initial.securityInfo?.role==='super_admin'?t('enhance.superAdmin'):t('admin.shell.admin')}</p></div></div>
    {failure&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{failure}</p>}
    <form onSubmit={saveProfile} className="sw-surface" noValidate><h2 className="mb-5 text-lg font-semibold">{t('enhance.personalInfo')}</h2><fieldset disabled={!!busy} className="grid gap-5 sm:grid-cols-2">
      {[['fullName','admin.common.name','name'],['phone','admin.common.phone','tel'],['profileImage','admin.profile.profile_image_url','url']].map(([name,label,type])=><label key={name} className={`block text-sm font-medium ${name==='profileImage'?'sm:col-span-2':''}`}>{t(label)}<input name={name} type={type==='name'?'text':type} autoComplete={type==='name'?'name':type==='tel'?'tel':'off'} value={fields[name]} onChange={event=>update(name,event.target.value)} aria-invalid={!!errors[name]} aria-describedby={errors[name]?`${name}-error`:undefined} className="sw-input mt-2"/>{errors[name]&&<span id={`${name}-error`} className="mt-1 block text-xs text-rose-700">{errors[name]}</span>}</label>)}
      <label className="text-sm font-medium sm:col-span-2">{t('admin.common.email')}<input type="email" readOnly value={initial.basicInfo.email||''} className="sw-input mt-2 !bg-slate-50 text-slate-600"/></label>
      <button type="submit" disabled={!dirty||!!busy} className="sw-button sw-button-primary justify-self-start disabled:opacity-50">{t(busy==='profile'?'admin.common.saving':'admin.profile.save_changes')}</button>
    </fieldset></form>
    <details className="sw-surface"><summary className="min-h-8 cursor-pointer text-lg font-semibold">{t('admin.profile.change_password')}</summary><form onSubmit={savePassword} noValidate className="mt-5"><fieldset disabled={!!busy} className="grid gap-5 sm:grid-cols-2">
      {[['oldPassword','admin.profile.current_password'],['newPassword','admin.profile.new_password'],['confirmPassword','admin.profile.confirm_new_password']].map(([name,label])=><PasswordField key={name} name={name} label={t(label)} value={password[name]} error={errors[name]} onChange={value=>{setPassword(current=>({...current,[name]:value}));setErrors(current=>({...current,[name]:''}));}}/>)}
      <button type="submit" className="sw-button sw-button-primary justify-self-start disabled:opacity-50" disabled={!!busy}>{t(busy==='password'?'admin.common.saving':'admin.profile.change_password')}</button>
    </fieldset></form></details>
  </div>;
}
function PasswordField({name,label,value,error,onChange}){
  const {t}=useTranslation();const [visible,setVisible]=useState(false);
  return <div className="block text-sm font-medium"><label htmlFor={name}>{label}</label><span className="relative mt-2 block"><input id={name} type={visible?'text':'password'} name={name} autoComplete={name==='oldPassword'?'current-password':'new-password'} value={value} onChange={event=>onChange(event.target.value)} aria-invalid={!!error} aria-describedby={error?`${name}-error`:undefined} minLength={name==='oldPassword'?undefined:8} className="sw-input pe-12"/><button type="button" onClick={()=>setVisible(current=>!current)} aria-label={t(visible?'enhance.hidePassword':'enhance.showPassword')} className="absolute end-1 top-0 grid size-11 place-items-center text-slate-600">{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></span>{error&&<span id={`${name}-error`} className="mt-1 block text-xs text-rose-700">{error}</span>}</div>;
}
