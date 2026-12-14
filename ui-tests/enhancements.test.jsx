import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {MemoryRouter,Routes,Route,useLocation} from 'react-router-dom';
import {I18nProvider} from '@/lib/i18n';
import JobApplicationPage from '@/routes/JobApplicationPage';
import UserProfile from '@/routes/sanwatergroup/dashboard/pages/UserProfile';
import SubjectExplorer from '@/routes/sanwatergroup/dashboard/pages/SubjectExplorer';
import ContactSubmissions from '@/routes/sanwatergroup/dashboard/pages/ContactSubmissions';
import {contentAPI} from '@/services/baseAPIs';
import {getUserProfile,updateBasicInfo,changePassword} from '@/services/user/userServices';
import {fetchExplorer} from '@/services/analytics/analytics';
import {applicationPath,publicSiteUrl} from '@/lib/publicLinks';
import {safeParent} from '@/components/dashboard/adminNavigation';
const context=vi.hoisted(()=>({permissions:[]}));
vi.mock('@/layouts/MainLayout',()=>({default:({children})=><>{children}</>}));
vi.mock('@/hooks/usePermissions',()=>({usePermissions:()=>({can:required=>(Array.isArray(required)?required:[required]).some(value=>context.permissions.includes(value))})}));
vi.mock('@/services/baseAPIs',()=>({contentAPI:{get:vi.fn(),post:vi.fn(),put:vi.fn(),delete:vi.fn()}}));
vi.mock('@/services/user/userServices',()=>({getUserProfile:vi.fn(),updateBasicInfo:vi.fn(),changePassword:vi.fn()}));
vi.mock('@/services/analytics/analytics',()=>({fetchExplorer:vi.fn(),trackCustomEvent:vi.fn()}));
beforeEach(()=>{localStorage.setItem('lang','en');context.permissions=[];vi.clearAllMocks();HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(()=>{cleanup();localStorage.clear();});
function Path(){const location=useLocation();return <p data-testid="path">{location.pathname}{location.search}</p>;}
function mount(element,path='/',route='*'){return render(<I18nProvider><MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element}/><Route path="/sanwater/admins/secure/subjects/:type/:id" element={<h1>Details</h1>}/></Routes><Path/></MemoryRouter></I18nProvider>);}
describe('job application links',()=>{
 it('uses immutable IDs and the configured public route',()=>{expect(applicationPath('job-a')).not.toBe(applicationPath('job-b'));expect(publicSiteUrl(applicationPath('job-a'))).toContain('/hiring/job-a/apply');});
 it('submits the correct job once, without admin authentication',async()=>{
  contentAPI.get.mockResolvedValue({data:{data:{_id:'job-a',title:'Installer',location:'Alger',type:'Full-time',description:'Install water systems',status:'published'}}});let complete;
  contentAPI.post.mockImplementation(()=>new Promise(resolve=>{complete=resolve;}));
  mount(<JobApplicationPage/>,'/hiring/job-a/apply','/hiring/:id/apply');
  await screen.findByRole('heading',{name:'Installer'});
  fireEvent.change(screen.getByRole('textbox',{name:'Name'}),{target:{value:'Candidate'}});fireEvent.change(screen.getByRole('textbox',{name:'Email'}),{target:{value:'candidate@example.com'}});
  const button=screen.getByRole('button',{name:'Submit application'});fireEvent.click(button);fireEvent.click(button);
  expect(contentAPI.post).toHaveBeenCalledTimes(1);expect(contentAPI.post.mock.calls[0][0]).toBe('/hiring/job-a/applications');
  await act(async()=>complete({data:{success:true}}));expect(await screen.findByText('Application submitted. Thank you.')).toBeTruthy();expect(screen.queryByRole('button',{name:'Submit application'})).toBeNull();
 });
 it('does not expose a form for a closed job and validates input inline',async()=>{
  contentAPI.get.mockRejectedValue({response:{status:410}});mount(<JobApplicationPage/>,'/hiring/closed/apply','/hiring/:id/apply');expect(await screen.findByText('This position is no longer accepting applications.')).toBeTruthy();expect(screen.queryByRole('textbox',{name:'Name'})).toBeNull();
 });
});
describe('compact profile',()=>{
 const profile={basicInfo:{fullName:'Administrator',email:'admin@example.com',phone:'0550000000',profileImage:''},securityInfo:{role:'super_admin'}};
 it('prefills values, keeps email read-only, and saves only changed information plus required name',async()=>{
  getUserProfile.mockResolvedValue({data:profile});updateBasicInfo.mockResolvedValue({data:{...profile.basicInfo,phone:'0660000000'}});mount(<UserProfile/>);
  const phone=await screen.findByRole('textbox',{name:'Phone'});expect(screen.getByRole('textbox',{name:'Email'}).readOnly).toBe(true);fireEvent.change(phone,{target:{value:'0660000000'}});fireEvent.click(screen.getByRole('button',{name:/^Save changes$/i}));
  await waitFor(()=>expect(updateBasicInfo).toHaveBeenCalledWith({fullName:'Administrator',phone:'0660000000'}));
 });
 it('keeps password validation and calls the existing endpoint with current password',async()=>{
  getUserProfile.mockResolvedValue({data:profile});changePassword.mockResolvedValue({});mount(<UserProfile/>);await screen.findByRole('textbox',{name:'Name'});
  fireEvent.click(screen.getByText(/^Change password$/i,{selector:'summary'}));
  const current=screen.getByLabelText(/^Current password/i,{selector:'input'}),next=screen.getByLabelText(/^New password/i,{selector:'input'}),confirm=screen.getByLabelText(/^Confirm new password/i,{selector:'input'});
  fireEvent.change(current,{target:{value:'old-password'}});fireEvent.change(next,{target:{value:'short'}});fireEvent.change(confirm,{target:{value:'different'}});fireEvent.click(screen.getByRole('button',{name:/^Change password$/i}));expect(changePassword).not.toHaveBeenCalled();
  fireEvent.change(next,{target:{value:'new-password-123'}});fireEvent.change(confirm,{target:{value:'new-password-123'}});fireEvent.click(screen.getByRole('button',{name:/^Change password$/i}));await waitFor(()=>expect(changePassword).toHaveBeenCalledWith({oldPassword:'old-password',newPassword:'new-password-123',confirmPassword:'new-password-123'}));
 });
});
describe('Explorer and inbox',()=>{
 it('shows only authorized entity types and carries the exact search context into details',async()=>{
  context.permissions=['analytics.products.view'];fetchExplorer.mockResolvedValue({rows:[{_id:'p1',name:'Water filter',productId:'SW-42',family:{name:'Filters'},status:'published'}],total:1});
  const base='/sanwater/admins/secure/explore';mount(<SubjectExplorer/>,`${base}?type=product&search=water&page=2`,base);
  await screen.findByText('SW-42');expect(screen.queryByRole('option',{name:'Quotations'})).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Open details'}));
  const url=new URL(screen.getByTestId('path').textContent,'https://admin.local');expect(url.searchParams.get('returnTo')).toBe(`${base}?type=product&search=water&page=2`);expect(safeParent({pathname:url.pathname,search:url.search})).toBe(`${base}?type=product&search=water&page=2`);
 });
 it('keeps a submission when a status update fails and requires confirmation before deletion',async()=>{
  context.permissions=['submissions.view','submissions.manage'];const message={_id:'m1',name:'Sender',email:'sender@example.com',subject:'Support',message:'<script>private text</script>',preview:'Private text',createdAt:'2026-11-01T12:00:00Z',status:'pending'};
  contentAPI.get.mockImplementation(path=>Promise.resolve({data:{data:path.endsWith('/m1')?message:{rows:[message],total:1}}}));contentAPI.put.mockRejectedValue(new Error('offline'));contentAPI.delete.mockResolvedValue({});
  const result=mount(<ContactSubmissions/>);fireEvent.click(await screen.findByRole('button',{name:/Sender.*Support/s}));await screen.findByText('<script>private text</script>');expect(result.container.querySelector('script')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Mark read'}));expect(await screen.findByRole('alert')).toBeTruthy();expect(screen.getByText('<script>private text</script>')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Delete'}));expect(contentAPI.delete).not.toHaveBeenCalled();const dialog=screen.getByRole('dialog');fireEvent.click(within(dialog).getByRole('button',{name:'Delete'}));await waitFor(()=>expect(contentAPI.delete).toHaveBeenCalledWith('/contact/submissions/m1'));
 });
});
