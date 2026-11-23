import { useId } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ResponsiveContainer, PieChart, Pie, Cell, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ScatterChart, Scatter, ZAxis, LineChart, Line, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import { useTranslation } from '@/lib/i18n';
import { useIntelligenceCopy } from '@/lib/intelligenceCopy';
import { categories, parts, dailySeries, paired, normalizedProfiles } from './chartTransforms';

const colors = ['#2563eb','#0f766e','#b45309','#7c3aed','#be123c','#475569'];
const tick = {fontSize:11,fill:'#475569'};
function useChartCopy() {
  const {t,lang,direction} = useTranslation();
  const tx = useIntelligenceCopy();
  const reduced = useReducedMotion();
  const unit = name => ({productViews:t('enhance.productViews'),articleViews:t('enhance.articleViews'),sessions:t('enhance.sessions'),leads:t('enhance.leads'),applications:t('enhance.applications'),quotations:t('enhance.quotations'),orders:t('enhance.orders'),events:t('enhance.events')}[name] || tx(name));
  return {t,tx,lang,direction,reduced,unit,format:value=>value == null ? '—' : new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(value)};
}
export function ChartContainer({title,description,unit,period,columns,rows,children,height=270,loading=false,onSelect,empty=false}) {
  const {t,tx,format} = useChartCopy(); const id = useId(); const accessibleLabel = `${title} · ${unit}`;
  return <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4" aria-labelledby={id} aria-busy={loading}>
    <div className="mb-3"><h3 id={id} className="text-sm font-semibold text-slate-900">{title}</h3>{description && <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>}
      <p className="mt-1 text-xs text-slate-500">{unit}{period?.from && <> · {period.from.slice(0,10)} → {period.to?.slice(0,10)} UTC</>}</p></div>
    {loading ? <p role="status" className="py-10 text-center text-sm">{tx('Loading analytics')}</p> : empty ? <p className="rounded-lg bg-slate-50 p-6 text-sm text-slate-600">{t('enhance.noChart')}</p> : <>
      <div style={{height}} className="min-w-0" dir="ltr" role="img" aria-label={accessibleLabel}><ResponsiveContainer width="100%" height="100%" minWidth={0}>{children}</ResponsiveContainer></div>
      <details className="mt-3 border-t border-slate-100 pt-2"><summary className="cursor-pointer py-2 text-xs font-medium text-blue-700">{t('enhance.chartData')}</summary>
        <div className="overflow-x-auto"><table className="w-full text-start text-xs"><caption className="sr-only">{title} · {unit}</caption><thead><tr>{columns.map(column=><th scope="col" key={column.key} className="p-2 text-start">{column.label}</th>)}</tr></thead>
          <tbody>{rows.map((row,index)=><tr key={index} className="border-t border-slate-100">{columns.map((column,cell)=><td key={column.key} className="p-2">{cell===0 && onSelect && row.record ? <button type="button" onClick={()=>onSelect(row.record)} className="min-h-9 text-start text-blue-700 underline">{row[column.key]}</button> : column.render ? column.render(row) : typeof row[column.key] === 'number' ? format(row[column.key]) : row[column.key] ?? '—'}</td>)}</tr>)}</tbody></table></div>
      </details></>}
  </section>;
}
export function ColumnChart({rows=[],labelKey='label',value='value',title,unit,period,onSelect,limit=8,compact=false,...rest}) {
  const {t,tx,reduced,format} = useChartCopy(); const data=categories(rows,labelKey,value,limit).map(row=>({...row,label:tx(row.label)}));
  return <ChartContainer {...rest} title={title || t('enhance.column')} unit={unit} period={period} rows={data} columns={[{key:'label',label:t('enhance.category')},{key:'value',label:unit}]} onSelect={onSelect} height={compact?210:280} empty={!data.length}>
    <BarChart data={data} margin={{top:8,right:12,bottom:30,left:4}}><CartesianGrid stroke="#e2e8f0" vertical={false}/><XAxis dataKey="label" tick={tick} interval={0} angle={-20} textAnchor="end" tickFormatter={label=>label.length>18?`${label.slice(0,17)}…`:label}/><YAxis domain={[0,'auto']} tick={tick} width={48} allowDecimals={false}/><Tooltip formatter={v=>[format(v),unit]} cursor={{fill:'#eff6ff'}}/><Bar dataKey="value" name={unit} fill={colors[0]} radius={[4,4,0,0]} maxBarSize={42} isAnimationActive={!reduced} animationDuration={240} onClick={onSelect ? row=>onSelect(row.record) : undefined} cursor={onSelect?'pointer':undefined}/></BarChart>
  </ChartContainer>;
}
export function DistributionChart({distribution,title,period,onSelect}) {
  const {t,tx,reduced,format,unit:unitLabel} = useChartCopy(); const result=parts(distribution?.rows); const data=result.rows.map(row=>({...row,label:row.other?t('enhance.other'):tx(row.label)})); const unit=unitLabel(distribution?.unit || 'Count');
  return <ChartContainer title={title || t('enhance.pie')} unit={`${unit} · n=${format(result.total)}`} period={period} description={distribution?.currentState?t('enhance.currentCohort'):t('enhance.sessionParts')} rows={data} columns={[{key:'label',label:t('enhance.category')},{key:'value',label:unit},{key:'share',label:t('enhance.share'),render:row=>`${format(row.share)}%`}]} onSelect={onSelect} empty={!data.length}>
    <PieChart><Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="45%" innerRadius="35%" outerRadius="68%" paddingAngle={1} isAnimationActive={!reduced} animationDuration={240} onClick={onSelect?row=>!row.other&&onSelect(row.record):undefined}>{data.map((row,index)=><Cell key={row.label} fill={colors[index%colors.length]}/>)}</Pie><Tooltip formatter={(value,name,item)=>[`${format(value)} (${format(item.payload.share)}%)`,name]}/><Legend iconType="circle" wrapperStyle={{fontSize:11}}/></PieChart>
  </ChartContainer>;
}
export function TimeSeriesChart({series,period,title}) {
  const {t,tx,reduced,format,lang,unit:unitLabel} = useChartCopy();const data=dailySeries(series,period); const unit=unitLabel(series?.unit || 'Count'); const monthly=data[0]?.monthly;
  const dates=value=>new Date(`${value}T00:00:00Z`).toLocaleDateString(lang,monthly?{month:'short',year:'numeric',timeZone:'UTC'}:{month:'short',day:'numeric',timeZone:'UTC'});
  const description=monthly ? (series?.missing==='zero'?t('enhance.completeMonths'):t('enhance.gapMonths')) : (series?.missing==='zero'?t('enhance.completeDays'):t('enhance.gapDays'));
  return <ChartContainer title={title || t('enhance.line')} unit={unit} period={series?.period || period} description={description} rows={data} columns={[{key:'date',label:tx('Date'),render:row=>monthly?row.date.slice(0,7):row.date},{key:'value',label:unit,render:row=>row.value==null?t('enhance.missing'):format(row.value)}]} empty={!data.some(row=>row.value!=null)}>
    <LineChart data={data} margin={{top:8,right:12,bottom:8,left:4}}><CartesianGrid stroke="#e2e8f0" vertical={false}/><XAxis dataKey="date" tick={tick} minTickGap={28} tickFormatter={dates}/><YAxis domain={[0,'auto']} tick={tick} width={48} allowDecimals={false}/><Tooltip filterNull={false} labelFormatter={date=>`${monthly?date.slice(0,7):date} UTC`} formatter={value=>[value==null?t('enhance.missing'):format(value),unit]}/><Line type="linear" dataKey="value" stroke={colors[0]} strokeWidth={2} dot={{r:2}} connectNulls={false} isAnimationActive={!reduced} animationDuration={240}/></LineChart>
  </ChartContainer>;
}
export function RelationshipChart({rows,x,y,label,xLabel,yLabel,period,onSelect}) {
  const {t,tx,reduced,format} = useChartCopy(); const data=paired(rows,x,y,label);
  return <ChartContainer title={t('enhance.scatter')} description={t('enhance.correlation')} unit={`${tx(xLabel)} × ${tx(yLabel)} · n=${data.records.length}`} period={period} rows={data.records} columns={[{key:'label',label:t('enhance.category')},{key:'x',label:tx(xLabel)},{key:'y',label:tx(yLabel)}]} onSelect={onSelect} empty={data.records.length<2}>
    <ScatterChart margin={{top:8,right:14,bottom:24,left:8}}><CartesianGrid stroke="#e2e8f0"/><XAxis type="number" dataKey="x" name={tx(xLabel)} domain={[0,'auto']} tick={tick} label={{value:tx(xLabel),position:'bottom',fontSize:11}}/><YAxis type="number" dataKey="y" name={tx(yLabel)} domain={[0,'auto']} tick={tick} width={48}/><ZAxis type="number" dataKey="count" range={[55,200]}/><Tooltip content={({active,payload})=>{const row=payload?.[0]?.payload;return active&&row?<div className="max-w-64 rounded-lg border border-slate-200 bg-white p-3 text-xs shadow"><p>{row.members.map(member=>member.label).join(', ')}</p><p>{tx(xLabel)}: {format(row.x)} · {tx(yLabel)}: {format(row.y)}</p>{row.count>1&&<p>{t('enhance.overlap',{count:row.count})}</p>}</div>:null;}}/><Scatter name={t('enhance.scatter')} data={data.points} fill={colors[1]} isAnimationActive={!reduced} animationDuration={240} onClick={onSelect?row=>row.members.length===1&&onSelect(row.record):undefined}/></ScatterChart>
  </ChartContainer>;
}
export function ProfileChart({rows,axes,label,period,onSelect}) {
  const {t,tx,reduced,format} = useChartCopy();const data=normalizedProfiles(rows,axes,label);if(!data)return null;
  const table=data.rows.flatMap(axis=>data.entities.map((entity,index)=>({label:entity.label,axis:tx(axis.label),raw:axis.values[index],score:axis[`score${index}`],min:axis.min,max:axis.max,record:entity.record})));
  const description = `${t('enhance.normalization')} ${t('enhance.population',{count:data.population,shown:data.entities.length})}`;
  return <ChartContainer title={t('enhance.radar')} description={description} unit={t('enhance.relativeScale')} period={period} rows={table} columns={[{key:'label',label:t('enhance.category')},{key:'axis',label:tx('Metric')},{key:'raw',label:t('enhance.raw')},{key:'score',label:t('enhance.score')},{key:'min',label:t('enhance.minimum')},{key:'max',label:t('enhance.maximum')}]} onSelect={onSelect}>
    <RadarChart data={data.rows.map(row=>({...row,label:tx(row.label)}))} outerRadius="60%"><PolarGrid/><PolarAngleAxis dataKey="label" tick={tick}/><PolarRadiusAxis domain={[0,100]} tick={{fontSize:10}} tickCount={3}/>{data.entities.map((entity,index)=><Radar key={index} name={entity.label} dataKey={`score${index}`} stroke={colors[index]} fill={colors[index]} fillOpacity={0.09} strokeDasharray={index===1?'5 3':index===2?'2 3':undefined} isAnimationActive={!reduced} animationDuration={240}/>)}<Tooltip formatter={value=>`${format(value)} / 100`}/><Legend wrapperStyle={{fontSize:11}}/></RadarChart>
  </ChartContainer>;
}
