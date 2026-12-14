import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

/**
 * Contextual actions menu. Renders in a portal so it is never clipped by
 * scrolling tables; children are plain <button>/<a> elements.
 * `children` may be a function receiving `close` for custom content.
 */
export default function ActionMenu({ label, children, trigger: triggerContent, className = '' }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const popup = useRef(null);
  const id = useId();
  const closeAndFocus = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const anchor = trigger.current.getBoundingClientRect();
      const menu = popup.current;
      const width = menu.offsetWidth, height = menu.offsetHeight;
      const left = document.documentElement.dir === 'rtl' ? anchor.left : anchor.right - width;
      const top = anchor.bottom + height + 6 <= window.innerHeight ? anchor.bottom + 6 : anchor.top - height - 6;
      menu.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
      menu.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
    };
    place(); popup.current.querySelector('button:not(:disabled),a')?.focus({ preventScroll: true });
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const outside = event => { if (!trigger.current.contains(event.target) && !popup.current?.contains(event.target)) setOpen(false); };
    const keys = event => {
      if (event.key === 'Escape') { event.preventDefault(); closeAndFocus(); return; }
      if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !popup.current?.contains(document.activeElement)) return;
      event.preventDefault();
      const items = [...popup.current.querySelectorAll('button:not(:disabled),a')];
      const index = items.indexOf(document.activeElement);
      items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    };
    document.addEventListener('pointerdown', outside); document.addEventListener('focusin', outside); document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); document.removeEventListener('keydown', keys); };
  }, [open]);
  return <>
    <button ref={trigger} type="button" aria-label={triggerContent ? undefined : label} aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={(event) => { event.stopPropagation(); setOpen(value => !value); }}
      onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); } }}
      className={triggerContent ? `sw-btn ${className}` : `sw-icon-btn ${className}`}>
      {triggerContent || <MoreHorizontal size={18} aria-hidden="true" />}
    </button>
    {open && createPortal(
      <div id={id} ref={popup} role="group" aria-label={label} className="sw-admin sw-action-menu fixed z-[100] grid max-h-[calc(100vh-16px)] w-60 max-w-[calc(100vw-16px)] gap-0.5 overflow-y-auto rounded-[10px] bg-white p-1.5 text-[13px] text-[var(--sw-ink)] shadow-[var(--sw-shadow-pop)] [&>a]:flex [&>a]:min-h-8 [&>a]:items-center [&>a]:gap-2 [&>a]:rounded-md [&>a]:px-2.5 [&>button]:flex [&>button]:min-h-8 [&>button]:items-center [&>button]:gap-2 [&>button]:rounded-md [&>button]:px-2.5 [&>button]:text-start [&>a:hover]:bg-[var(--sw-hover)] [&>button:hover]:bg-[var(--sw-hover)] [&>button:disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-[var(--sw-muted)]"
        onClick={event => { event.stopPropagation(); if (event.target.closest('a,button')) closeAndFocus(); }}>
        {typeof children === 'function' ? children(closeAndFocus) : children}
      </div>, document.body)}
  </>;
}
