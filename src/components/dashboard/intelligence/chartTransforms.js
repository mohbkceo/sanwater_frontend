// Keep absent values distinct from measured zero. Charts never invent observations.
export const measured = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
export function categories(rows = [], label = 'label', value = 'value', limit = 8) {
  return rows.filter(row => measured(row[value])).map(row => ({ ...row, label: String(row[label] || '—'), value: row[value], record: row.record || row }))
    .sort((a,b) => b.value - a.value || a.label.localeCompare(b.label)).slice(0,limit);
}
export function parts(rows = [], limit = 6) {
  const all = categories(rows,'label','value',Infinity).filter(row => row.value > 0);
  const total = all.reduce((sum,row) => sum + row.value,0);
  if (!Number.isFinite(total) || !total) return { rows:[],total:0 };
  const visible = all.length > limit ? [...all.slice(0,limit-1), { label:'Other',value:all.slice(limit-1).reduce((sum,row)=>sum+row.value,0), other:true }] : all;
  return { rows:visible.map(row=>({...row,share:100*row.value/total})),total };
}
const day = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(+parsed) && parsed.toISOString().slice(0,10) === value ? +parsed : null;
};
export function dailySeries(series, period = {}) {
  if (!series) return [];
  const observed = new Map();
  for (const row of series.rows || []) if (day(row.date) != null && measured(row.value)) observed.set(row.date,(observed.get(row.date)||0)+row.value);
  const dates = [...observed.keys()].sort();
  const start = day((series.period?.from || period.from || dates[0] || '').slice(0,10));
  const end = day((series.period?.to || period.to || dates.at(-1) || '').slice(0,10));
  if (start == null || end == null || end < start) return [];
  if ((end-start)/86400000 > 366) {
    const months = new Map();
    for (const [date,value] of observed) if (day(date) >= start && day(date) <= end) {
      const key = `${date.slice(0,7)}-01`; months.set(key,(months.get(key)||0)+value);
    }
    const first = new Date(start), last = new Date(end);
    const span = (last.getUTCFullYear()-first.getUTCFullYear())*12+last.getUTCMonth()-first.getUTCMonth();
    if (span > 1200) return []; // Bound malformed or impractically large date ranges.
    const result = [];
    const at = new Date(start); at.setUTCDate(1);
    for (let index=0;index<=span;index++) {
      const date = at.toISOString().slice(0,10);
      result.push({date,value:months.has(date)?months.get(date):series.missing==='zero'?0:null,monthly:true});
      at.setUTCMonth(at.getUTCMonth()+1);
    }
    return result;
  }
  const rows = [];
  for (let at = start; at <= end; at += 86400000) {
    const date = new Date(at).toISOString().slice(0,10);
    rows.push({date,value:observed.has(date) ? observed.get(date) : series.missing === 'zero' ? 0 : null});
  }
  return rows;
}
export function paired(rows = [], x, y, label) {
  const records = rows.filter(row=>measured(row[x]) && measured(row[y])).map(row=>({x:row[x],y:row[y],label:String(row[label] || '—'),record:row}));
  const groups = new Map();
  for (const row of records) { const key = `${row.x}:${row.y}`; const group = groups.get(key) || {...row,members:[]}; group.members.push(row);groups.set(key,group); }
  return {records,points:[...groups.values()].map(row=>({...row,count:row.members.length}))};
}
export function normalizedProfiles(rows = [], axes = [], label, limit = 3) {
  const complete = rows.filter(row=>axes.every(axis=>measured(row[axis.key])));
  if (complete.length < 3 || axes.length < 3) return null;
  const bounds = axes.map(axis=>({...axis,min:Math.min(...complete.map(row=>row[axis.key])),max:Math.max(...complete.map(row=>row[axis.key]))}));
  if (bounds.filter(axis=>axis.max > axis.min).length < 3) return null;
  const selected = [...complete].sort((a,b)=>b[axes[0].key]-a[axes[0].key] || String(a[label]).localeCompare(String(b[label]))).slice(0,limit);
  return {population:complete.length,entities:selected.map(row=>({label:String(row[label] || '—'),record:row})),rows:bounds.map(axis=>({ ...axis,values:selected.map(row=>row[axis.key]),...Object.fromEntries(selected.map((row,index)=>[`score${index}`,axis.max===axis.min?50:100*(row[axis.key]-axis.min)/(axis.max-axis.min)])) }))};
}
