import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import ActionMenu from '@/components/dashboard/ActionMenu';
afterEach(cleanup);
it('opens outside clipping containers, supports Escape, and restores trigger focus',()=>{
 const action=vi.fn();const {container}=render(<div style={{overflow:'hidden'}}><ActionMenu label="Record actions"><button onClick={action}>Copy link</button></ActionMenu></div>);
 const trigger=screen.getByRole('button',{name:'Record actions'});fireEvent.click(trigger);const item=screen.getByRole('button',{name:'Copy link'});expect(container.contains(item)).toBe(false);expect(document.activeElement).toBe(item);
 fireEvent.keyDown(item,{key:'Escape'});expect(screen.queryByRole('button',{name:'Copy link'})).toBeNull();expect(document.activeElement).toBe(trigger);
 fireEvent.click(trigger);fireEvent.click(screen.getByRole('button',{name:'Copy link'}));expect(action).toHaveBeenCalledTimes(1);expect(trigger.getAttribute('aria-expanded')).toBe('false');
});
