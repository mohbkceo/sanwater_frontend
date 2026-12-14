import { useEffect, useMemo, useState } from 'react';
import { useBeforeUnload } from 'react-router-dom';
import { useTranslation } from '@/lib/i18n';
import useAdminNavigationGuard from '@/hooks/useAdminNavigationGuard';
import ShippingCommunes from '@/components/products/admin/ShippingCommunes';
import { useIntelligenceCopy } from '@/lib/intelligenceCopy';
import { exportShippingCsv, importShippingCsv } from '@/services/shipping/shippingCsv';
import { getAdminShipping, saveBulkShipping, saveWilaya } from '@/services/shipping/shippingServices';

const emptyWilaya = (code, name) => ({ code, name, homePrice: null, stopDeskPrice: null, homeEnabled: true, stopDeskEnabled: true, communes: [] });
const numberValue = value => value === '' ? null : Number(value);
const inputClass = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400';
const buttonClass = 'rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 disabled:opacity-50';

function PriceInput({ label, value, onChange }) {
  return <label className="block text-xs font-medium text-slate-600">{label}<input className={`${inputClass} mt-1`} type="number" min="0" step="0.01" placeholder="—" value={value ?? ''} onChange={event => onChange(numberValue(event.target.value))} /></label>;
}
function Availability({ label, checked, onChange }) {
  return <label className="flex items-center gap-2 text-xs font-medium text-slate-600"><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />{label}</label>;
}

export default function ShippingPricesPage() {
  const tx = useIntelligenceCopy();
  const { t } = useTranslation();
  const [wilayas, setWilayas] = useState([]);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [selectedCode, setSelectedCode] = useState('');
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState({});
  const [newWilaya, setNewWilaya] = useState({ code: '', name: '' });
  const [csvPreview, setCsvPreview] = useState(null);

  const dirty = Object.keys(drafts).length > 0;
  useAdminNavigationGuard(dirty, t('catalog.discard'));
  useBeforeUnload(event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });

  async function reload() {
    if (dirty && !window.confirm(t('catalog.discard'))) return;
    setBusy(true); setError('');
    try {
      const data = await getAdminShipping();
      const rows = data.wilayas || [];
      setWilayas(rows);
      setSelectedCode(current => rows.some(({ code }) => code === current) ? current : rows[0]?.code || '');
      setRevision(data.revision || 0);
      setDrafts({}); setCsvPreview(null);
    } catch (err) { setError(err.response?.data?.message || tx('Could not load shipping tariffs.')); }
    finally { setBusy(false); }
  }
  useEffect(() => { reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => wilayas.filter(item => `${item.code} ${item.name}`.toLowerCase().includes(search.toLowerCase())), [wilayas, search]);
  const current = drafts[selectedCode] || wilayas.find(item => item.code === selectedCode);
  function select(code) { setSelectedCode(code); setError(''); setMessage(''); }
  function edit(updater) { setDrafts(previous => ({ ...previous, [selectedCode]: updater(structuredClone(previous[selectedCode] || current)) })); setMessage(''); }
  function addWilaya() {
    const code = newWilaya.code.trim(), name = newWilaya.name.trim();
    if (!code || !name || wilayas.some(item => item.code === code)) return setError(tx('Enter a unique wilaya code and name.'));
    const entry = emptyWilaya(code, name);
    setWilayas(previous => [...previous, entry]); setSelectedCode(code);
    setDrafts(previous => ({ ...previous, [code]: entry }));
    setNewWilaya({ code: '', name: '' }); setError('');
  }
  async function saveOne() {
    if (!current) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const data = await saveWilaya(revision, current);
      setWilayas([...data.wilayas, ...wilayas.filter(item => !data.wilayas.some(saved => saved.code === item.code))]); setRevision(data.revision);
      setDrafts(previous => { const next = { ...previous }; delete next[current.code]; return next; });
      setMessage(tx('Shipping tariff saved.'));
    } catch (err) { setError(err.response?.data?.message || tx('Could not save shipping tariff.')); }
    finally { setBusy(false); }
  }
  async function saveAll() {
    if (!wilayas.length) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const updates = wilayas.map(item => drafts[item.code] || item);
      const data = await saveBulkShipping(revision, updates);
      setWilayas(data.wilayas); setRevision(data.revision); setDrafts({});
      setMessage(tx('All shipping tariffs saved.'));
    } catch (err) { setError(err.response?.data?.message || tx('Could not save shipping tariffs.')); }
    finally { setBusy(false); }
  }
  async function importFile(file) {
    if (!file) return;
    setError(''); setMessage(''); setCsvPreview(null);
    try {
      const parsed = importShippingCsv(await file.text());
      // A wilaya-only tariff CSV must not erase existing communes and pickup offices.
      for (const w of parsed) {
        const existing = wilayas.find(item => item.code === w.code);
        if (!w.communes.length && existing?.communes.length) w.communes = existing.communes;
      }
      await saveBulkShipping(revision, parsed, true);
      setCsvPreview(parsed);
      setMessage(`${parsed.length} ${tx('wilayas validated. Review and apply the import.')}`);
    } catch (err) { setError(err.response?.data?.message || err.message); }
  }
  async function applyImport() {
    if (!csvPreview || (dirty && !window.confirm(t('catalog.discard')))) return;
    setBusy(true); setError('');
    try {
      const data = await saveBulkShipping(revision, csvPreview);
      setWilayas(data.wilayas); setRevision(data.revision); setDrafts({}); setCsvPreview(null);
      setMessage(tx('CSV import applied.'));
    } catch (err) { setError(err.response?.data?.message || tx('Could not import CSV.')); }
    finally { setBusy(false); }
  }
  function exportCsv() {
    const blob = new Blob(['\uFEFF', exportShippingCsv(wilayas)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'noest-shipping-tariffs.csv'; link.click();
    URL.revokeObjectURL(url);
  }

  return <section className="pb-6">
    <div className="mx-auto max-w-[1800px] space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h1 className="text-2xl font-semibold text-slate-950">{tx('Edit Shipping Prices')}</h1><p className="mt-1 text-sm text-slate-500">{t('catalog.shippingInheritance')} </p></div>
          <div className="flex flex-wrap gap-2"><button className={buttonClass} onClick={reload} disabled={busy}>{tx('Reload')}</button><button className={buttonClass} onClick={exportCsv} disabled={busy}>{tx('Export CSV')}</button><label className={`${buttonClass} cursor-pointer`}>{tx('Import CSV')}<input type="file" accept=".csv,text/csv" className="sr-only" onChange={event => { importFile(event.target.files?.[0]); event.target.value = ''; }} /></label><button className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" onClick={saveAll} disabled={busy || !wilayas.length}>{tx('Save all')}</button></div>
        </div>
        {csvPreview && <div className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-800">{csvPreview.length} {tx('wilayas ready to import.')} <button className="ms-3 font-semibold underline" disabled={busy} onClick={applyImport}>{tx('Apply validated import')}</button><button className="ms-3 underline" onClick={() => setCsvPreview(null)}>{tx('Cancel')}</button></div>}
        {csvPreview && <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className="w-full text-start text-sm"><thead><tr>{['Wilaya','Home price (DA)','Stop Desk price (DA)','Communes and overrides'].map(label => <th key={label} className="p-2 text-start">{tx(label)}</th>)}</tr></thead><tbody>{csvPreview.map(row => <tr key={row.code}><td className="p-2">{row.code} — {row.name}</td><td className="p-2">{row.homeEnabled ? row.homePrice ?? '—' : t('catalog.unavailable')}</td><td className="p-2">{row.stopDeskEnabled ? row.stopDeskPrice ?? '—' : t('catalog.unavailable')}</td><td className="p-2">{row.communes.length}</td></tr>)}</tbody></table></div>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      </header>
      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rounded-3xl border border-slate-200 bg-white p-4">
          <input className={inputClass} type="search" placeholder={tx('Search wilayas')} value={search} onChange={event => setSearch(event.target.value)} />
          <select className={`${inputClass} mt-2 lg:hidden`} aria-label={tx('Wilaya')} value={selectedCode} onChange={(event) => select(event.target.value)}>
            {!current && <option value="">—</option>}
            {current && !filtered.some((row) => row.code === selectedCode) && <option value={selectedCode}>{current.name}</option>}
            {filtered.map((item) => <option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}
          </select>
          <div className="mt-3 hidden max-h-[55vh] lg:block space-y-1 overflow-y-auto">{filtered.map(item => <button key={item.code} className={`w-full rounded-xl px-3 py-2 text-start text-sm ${selectedCode === item.code ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'}`} onClick={() => select(item.code)}>{item.code} — {item.name}</button>)}{!filtered.length && <p className="p-3 text-sm text-slate-500">{busy ? tx('Loading…') : tx('No wilayas configured.')}</p>}</div>
          <details className="mt-3 space-y-2 border-t pt-2"><summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold text-blue-800">{tx('Add wilaya')}</summary><input className={inputClass} placeholder={tx('Code')} value={newWilaya.code} onChange={event => setNewWilaya(v => ({ ...v, code: event.target.value }))} /><input className={inputClass} placeholder={tx('Name')} value={newWilaya.name} onChange={event => setNewWilaya(v => ({ ...v, name: event.target.value }))} /><button className={buttonClass} onClick={addWilaya} disabled={busy}>{tx('Add wilaya')}</button></details>
        </aside>
        <fieldset disabled={busy} className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
          {!current ? <p className="text-sm text-slate-500">{tx('Select a wilaya or import a CSV tariff list.')}</p> : <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold text-slate-900">{current.code} — {current.name}</h2><button className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" onClick={saveOne} disabled={busy}>{tx('Save wilaya')}</button></div>
            <div className="grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2"><PriceInput label={tx('Home price (DA)')} value={current.homePrice} onChange={value => edit(w => ({ ...w, homePrice: value }))} /><PriceInput label={tx('Stop Desk price (DA)')} value={current.stopDeskPrice} onChange={value => edit(w => ({ ...w, stopDeskPrice: value }))} /><Availability label={tx('Home available')} checked={current.homeEnabled} onChange={value => edit(w => ({ ...w, homeEnabled: value }))} /><Availability label={tx('Stop Desk available')} checked={current.stopDeskEnabled} onChange={value => edit(w => ({ ...w, stopDeskEnabled: value }))} /></div>
            <ShippingCommunes key={current.code} wilaya={current} onChange={edit} />
          </div>}
        </fieldset>
      </div>
    </div>
  </section>;
}
