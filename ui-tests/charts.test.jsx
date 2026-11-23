import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {I18nProvider} from '@/lib/i18n';
import {ColumnChart,DistributionChart,TimeSeriesChart,RelationshipChart,ProfileChart} from '@/components/dashboard/intelligence/Charts';
vi.mock('recharts',async importOriginal=>{const actual=await importOriginal();const React=await import('react');return {...actual,ResponsiveContainer:({children})=>React.cloneElement(children,{width:700,height:270})};});
vi.mock('framer-motion',()=>({useReducedMotion:()=>true}));
afterEach(cleanup);
const period={from:'2026-11-01',to:'2026-11-03'};
const rows=[{name:'Filter A',x:10,y:2,z:1},{name:'Filter B',x:20,y:5,z:2},{name:'Filter C',x:30,y:8,z:3}];
it('renders all five Recharts types with actual observations and accessible data alternatives',()=>{
 localStorage.setItem('lang','en');const select=vi.fn();const {container}=render(<I18nProvider><div>
 <ColumnChart rows={rows} labelKey="name" value="x" title="Measured views" unit="Views" period={period} onSelect={select}/>
 <DistributionChart distribution={{rows:[{label:'applied',value:2},{label:'hired',value:1}],unit:'applications',currentState:true}} period={period}/>
 <TimeSeriesChart series={{rows:[{date:'2026-11-01',value:1},{date:'2026-11-03',value:2}],unit:'events',missing:'unknown'}} period={period}/>
 <RelationshipChart rows={rows} label="name" x="x" y="y" xLabel="Views" yLabel="Applications" period={period} onSelect={select}/>
 <ProfileChart rows={rows} label="name" axes={['x','y','z'].map(key=>({key,label:key}))} period={period} onSelect={select}/>
 </div></I18nProvider>);
 expect(container.querySelectorAll('.recharts-wrapper').length).toBe(5);expect(screen.getAllByText('View chart data').length).toBe(5);expect(screen.getAllByRole('table',{hidden:true}).length).toBe(5);expect(screen.getByText('Missing')).toBeTruthy();fireEvent.click(screen.getAllByRole('button',{name:'Filter A',hidden:true})[0]);expect(select).toHaveBeenCalledWith(rows[0]);
});
it('uses explicit empty states and omits unsupported radar comparisons',()=>{
 const {container}=render(<I18nProvider><ColumnChart rows={[]} unit="Views"/><DistributionChart distribution={{rows:[],unit:'orders'}}/><TimeSeriesChart series={{rows:[],missing:'unknown'}}/><ProfileChart rows={rows.slice(0,2)} axes={['x','y','z'].map(key=>({key,label:key}))} label="name"/></I18nProvider>);expect(container.querySelector('svg')).toBeNull();expect(screen.getAllByText('No comparable observations in this period.').length).toBe(3);
});
