import { useState } from 'react';
import { useIntelligenceCopy } from '@/lib/intelligenceCopy';
import { useTranslation } from '@/lib/i18n';
import { domainChartConfig } from './domainChartData';
import { ColumnChart, DistributionChart, TimeSeriesChart, RelationshipChart, ProfileChart } from './Charts';

const profiles = {
  products:[{key:'uniqueViews',label:'Viewers'},{key:'salesIntent',label:'Sales intent'},{key:'qualifiedLeads',label:'Qualified leads'},{key:'orders',label:'Won deals'}],
  hiring:[{key:'views',label:'Views'},{key:'applyClicks',label:'Apply clicks'},{key:'applications',label:'Applications'}],
  content:[{key:'readers',label:'Readers'},{key:'productClicks',label:'Product clicks'},{key:'contactClicks',label:'Contact clicks'}],
};
export default function DomainChart({domain,report,compact=false,onRow}) {
  const tx=useIntelligenceCopy();const {t}=useTranslation(); const config=domainChartConfig[domain];
  const [metric,setMetric]=useState('');if(!config)return null;
  const selected=config.metrics[metric]?metric:Object.keys(config.metrics)[0];const rows=report?.[config.rows] || []; const axes=profiles[domain];
  return <div className="min-w-0 space-y-4">
    {Object.keys(config.metrics).length>1 && <label className="flex items-center justify-end gap-2 text-xs text-slate-600">{tx('Metric')}<select aria-label={tx('Metric')} value={selected} onChange={event=>setMetric(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2">{Object.entries(config.metrics).map(([key,label])=><option key={key} value={key}>{tx(label)}</option>)}</select></label>}
    <ColumnChart rows={rows} labelKey={config.label} value={selected} title={tx('Performance chart')} unit={tx(config.metrics[selected])} period={report?.period} description={t('enhance.ranked',{count:compact?5:8,total:rows.length})} compact={compact} limit={compact?5:8} onSelect={onRow}/>
    {!compact && <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
      {report?.timeSeries && <TimeSeriesChart series={report.timeSeries} period={report.period}/>}
      {report?.distribution && <DistributionChart distribution={report.distribution} period={report.period}/>}
      {axes && <><RelationshipChart rows={rows} label={config.label} x={axes[0].key} y={axes.at(-1).key} xLabel={axes[0].label} yLabel={axes.at(-1).label} period={report?.period} onSelect={onRow}/><ProfileChart rows={rows} axes={axes} label={config.label} period={report?.period} onSelect={onRow}/></>}
    </div>}
  </div>;
}
