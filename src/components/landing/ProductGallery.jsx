import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Expand, ImageOff, X } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export default function ProductGallery({ product, variant }) {
  const { t, direction } = useTranslation();
  const dialog = useRef(null);
  const swipe = useRef(null);
  const [chosen, setChosen] = useState(null);
  const [broken, setBroken] = useState([]);
  const images = [...new Set([...(product.gallery || []), variant?.image].filter(Boolean))].filter(url => !broken.includes(url));
  const active = [chosen, variant?.image, images[0]].find(url => images.includes(url));
  const index = images.indexOf(active);
  const label = t('landing.photo', { number: index + 1, count: images.length });
  const description = variant?.image === active ? Object.values(variant?.options || {}).join(' · ') : '';
  const alt = [product.name || product.productId, description, label].filter(Boolean).join(' — ');

  function move(by) {
    if (images.length > 1) setChosen(images[(index + by + images.length) % images.length]);
  }
  function onKeyDown(event) {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const forward = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    move(event.key === forward ? 1 : -1);
  }
  function finishSwipe(event) {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) move((dx < 0 ? 1 : -1) * (direction === 'rtl' ? -1 : 1));
  }
  const gestures = {
    onTouchStart: e => { swipe.current = e.touches.length === 1 ? e.touches[0] : null; },
    onTouchEnd: finishSwipe,
    onTouchCancel: () => { swipe.current = null; },
  };
  const arrows = images.length > 1 && (
    <div className="sw-arrows">
      <button type="button" className="sw-icon" onClick={() => move(-1)} aria-label={t('commerce.previous')}><ArrowLeft /></button>
      <button type="button" className="sw-icon" onClick={() => move(1)} aria-label={t('commerce.next')}><ArrowRight /></button>
    </div>
  );
  return (
    <section aria-label={t('landing.gallery')} className="sw-gallery" onKeyDown={onKeyDown}>
      <div className="sw-stage" {...gestures}>
        {active ? <>
          <img key={active} className="sw-main-photo" src={active} alt={alt} fetchPriority="high" decoding="async"
            onError={() => setBroken(previous => [...previous, active])} />
          <button type="button" className="sw-icon sw-enlarge" aria-label={t('landing.zoom')}
            onClick={() => dialog.current?.showModal()}><Expand /></button>
        </> : <div className="sw-no-photo"><ImageOff aria-hidden="true" /><span>{t('landing.noPhoto')}</span></div>}
      </div>
      {images.length > 0 && <div className="sw-gallery-foot">
        {images.length > 1 && <div className="sw-thumbs">
          {images.map((url, i) => <button type="button" key={url} aria-pressed={url === active}
            aria-label={t('landing.photo', { number: i + 1, count: images.length })} onClick={() => setChosen(url)}>
            <img loading="lazy" decoding="async" src={url} alt="" />
          </button>)}
        </div>}
        <span className="sw-count" dir="ltr" aria-live="polite" aria-atomic="true" aria-label={label}>
          <b>{String(index + 1).padStart(2, '0')}</b> / {String(images.length).padStart(2, '0')}
        </span>
        {arrows}
      </div>}
      <dialog className="sw-lightbox" ref={dialog} aria-label={t('landing.gallery')}
        onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
        <div className="sw-lightbox-shell" {...gestures}>
          <div className="sw-lightbox-tools"><span>{product.name || product.productId}</span>
            <button className="sw-icon" type="button" onClick={() => dialog.current.close()} aria-label={t('landing.close')}><X /></button>
          </div>
          {active && <img src={active} alt={alt} loading="lazy" />}
          <div className="sw-lightbox-tools"><span aria-live="polite">{label}</span>{arrows}</div>
        </div>
      </dialog>
    </section>
  );
}
