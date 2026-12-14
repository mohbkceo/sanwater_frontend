import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

export default function ActionMenu({ label, children }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const popup = useRef(null);
  const id = useId();
  const closeAndFocus = () => { setOpen(false); trigger.current?.focus({preventScroll:true}); };
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const anchor = trigger.current.getBoundingClientRect();
      const menu = popup.current;
      const width = menu.offsetWidth, height = menu.offsetHeight;
      const left = document.documentElement.dir === 'rtl' ? anchor.left : anchor.right - width;
      const top = anchor.bottom + height + 6 <= window.innerHeight ? anchor.bottom + 6 : anchor.top - height - 6;
      menu.style.left = `${Math.max(8,Math.min(left,window.innerWidth-width-8))}px`;
      menu.style.top = `${Math.max(8,Math.min(top,window.innerHeight-height-8))}px`;
    };
    place(); popup.current.querySelector('button,a')?.focus({preventScroll:true});
    window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
    return () => {window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};
  },[open]);
  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!trigger.current.contains(event.target) && !popup.current?.contains(event.target)) setOpen(false); };
    const escape = event => { if (event.key === 'Escape') {event.preventDefault();closeAndFocus();} };
    document.addEventListener('pointerdown',outside);document.addEventListener('focusin',outside);document.addEventListener('keydown',escape);
    return () => {document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside);document.removeEventListener('keydown',escape);};
  },[open]);
  return <><button ref={trigger} type="button" aria-label={label} aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>setOpen(value=>!value)} onKeyDown={event=>{if(event.key==='ArrowDown'){event.preventDefault();setOpen(true);}}} className="grid size-10 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50"><MoreHorizontal size={18} aria-hidden="true"/></button>
    {open && createPortal(<div id={id} ref={popup} className="fixed z-[100] grid max-h-[calc(100vh-16px)] w-56 max-w-[calc(100vw-16px)] gap-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 font-sans text-sm text-slate-800 shadow-lg [&>a]:flex [&>a]:min-h-10 [&>a]:items-center [&>a]:rounded-lg [&>a]:px-3 [&>button]:min-h-10 [&>button]:rounded-lg [&>button]:px-3 [&>button]:text-start [&>a:hover]:bg-slate-50 [&>button:hover]:bg-slate-50" onClick={event=>{if(event.target.closest('a,button'))closeAndFocus();}}>{children}</div>,document.body)}
  </>;
}
