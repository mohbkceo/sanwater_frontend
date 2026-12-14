import { Check, Minus, Plus } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { canChoose } from './variants';

export default function ProductOptions({ groups, variants, choices, onSelect, quantityText, quantity, max, onQuantity, busy, notice, unavailable }) {
  const { t } = useTranslation();
  return <section className="sw-options" aria-labelledby="sw-options-title">
    {groups.length > 0 && <h2 id="sw-options-title" tabIndex={-1} className="sw-section-title">{t('landing.configure')}</h2>}
    {groups.map(group => {
      const selected = choices[group.name] || '';
      const enabled = label => !busy && canChoose(groups, variants, choices, group.name, label);
      return <fieldset className="sw-group" key={group.name} disabled={busy} data-incomplete={!selected || undefined}>
        <legend>{group.name}{selected && <span className="sw-selected-name">{selected}</span>}</legend>
        {group.values.length > 10 ? <select aria-label={group.name} value={selected}
          onChange={e => onSelect(group.name, e.target.value)}>
          <option disabled value="">{t('landing.choose')}</option>
          {group.values.map(({ label }) => <option key={label} value={label} disabled={!enabled(label)}>
            {label}{!enabled(label) && !busy ? ' — ' + t('landing.unavailableOption') : ''}
          </option>)}
        </select> : <div className="sw-chips">
          {group.values.map(({ label, hex }) => <label key={label} className="sw-choice"
            title={!enabled(label) && !busy ? t('landing.unavailableOption') : undefined}>
            <input type="radio" name={'sw-option-' + group.name} value={label} checked={selected === label}
              disabled={!enabled(label)} aria-label={enabled(label) || busy ? label : label + ' — ' + t('landing.unavailableOption')}
              onChange={() => onSelect(group.name, label)} />
            <span className="sw-chip">
              {hex && <i aria-hidden="true" className="sw-swatch" style={{ backgroundColor: hex }} />}
              <span>{label}</span>
              {selected === label && <Check aria-hidden="true" size={14} />}
            </span>
          </label>)}
        </div>}
      </fieldset>;
    })}
    {notice && <p role="status" className="sw-note">{t('landing.cleared')}</p>}
    {unavailable && <p role="status" className="sw-note">{t('landing.unavailableConfiguration')}</p>}
    <div className="sw-quantity">
      <label htmlFor="sw-quantity">{t('commerce.quantity')}</label>
      <div className="sw-stepper">
        <button type="button" aria-label={t('landing.decrease')} disabled={busy || (quantity ?? 1) <= 1}
          onClick={() => onQuantity(String(quantity - 1))}><Minus size={17} /></button>
        <input id="sw-quantity" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" disabled={busy}
          aria-invalid={quantity === null} aria-describedby={quantity === null ? 'sw-quantity-error' : undefined}
          value={quantityText} onChange={e => onQuantity(e.target.value)} />
        <button type="button" aria-label={t('landing.increase')} disabled={busy || quantity >= max}
          onClick={() => onQuantity(String(quantity === null ? 1 : quantity + 1))}><Plus size={17} /></button>
      </div>
    </div>
    {quantity === null && <p className="sw-input-error" id="sw-quantity-error" role="status">{t('landing.quantityError', { max })}</p>}
  </section>;
}
