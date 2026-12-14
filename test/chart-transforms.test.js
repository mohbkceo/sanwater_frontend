import test from 'node:test';
import assert from 'node:assert/strict';
import {categories,parts,dailySeries,paired,normalizedProfiles} from '../src/components/dashboard/intelligence/chartTransforms.js';
test('columns retain measured zeros and reject absent, negative, string and nonfinite values',()=>{
 assert.deepEqual(categories([{label:'zero',value:0},{label:'null',value:null},{value:'2'},{value:NaN},{value:-1},{label:'two',value:2}]).map(row=>[row.label,row.value]),[['two',2],['zero',0]]);
});
test('pie shares use the full mutually exclusive population including grouped small categories',()=>{
 const result=parts(Array.from({length:8},(_,i)=>({label:String(i),value:i+1})),4);
 assert.equal(result.total,36);assert.equal(result.rows.length,4);assert.equal(result.rows.at(-1).other,true);assert.ok(Math.abs(result.rows.reduce((s,r)=>s+r.share,0)-100)<1e-10);assert.equal(parts([{value:0}]).total,0);
});
test('daily series sorts UTC buckets, preserves gaps, rejects invalid dates, and fills only complete persisted coverage',()=>{
 const period={from:'2026-11-01',to:'2026-11-03'}; const rows=[{date:'2026-11-03',value:2},{date:'2026-11-01',value:0},{date:'2026-02-31',value:10},{date:'2026-11-02',value:null}];
 assert.deepEqual(dailySeries({rows,missing:'unknown'},period).map(row=>row.value),[0,null,2]);assert.deepEqual(dailySeries({rows,missing:'zero'},period).map(row=>row.value),[0,0,2]);assert.deepEqual(dailySeries({rows}, {from:'invalid',to:period.to}),[]);
});
test('scatter keeps paired zeros and exact overlap counts, without pairing unrelated rows',()=>{
 const data=paired([{name:'a',x:0,y:2},{name:'b',x:0,y:2},{name:'c',x:1,y:null},{name:'d',x:4,y:3}],'x','y','name');assert.equal(data.records.length,3);assert.equal(data.points.length,2);assert.equal(data.points[0].count,2);assert.equal(data.points[0].x,0);
});
test('long commerce histories group actual UTC counts by month, including partial interval boundaries',()=>{
 const period={from:'2024-01-15',to:'2026-01-20'};const rows=[{date:'2024-01-01',value:99},{date:'2024-01-15',value:2},{date:'2024-01-16',value:3},{date:'2026-01-20',value:1},{date:'2026-01-21',value:99}];
 const complete=dailySeries({rows,missing:'zero'},period);assert.equal(complete.length,25);assert.equal(complete[0].value,5);assert.equal(complete[1].value,0);assert.equal(complete.at(-1).value,1);assert.ok(complete.every(row=>row.monthly));assert.equal(dailySeries({rows,missing:'unknown'},period)[1].value,null);
});
test('radar normalization uses complete comparable population and documents raw minima and maxima',()=>{
 const axes=['x','y','z','flat'].map(key=>({key,label:key}));const rows=[{name:'a',x:0,y:10,z:4,flat:7},{name:'b',x:10,y:20,z:8,flat:7},{name:'c',x:20,y:30,z:12,flat:7},{name:'absent',x:50,y:null,z:100,flat:7}];
 const result=normalizedProfiles(rows,axes,'name');assert.equal(result.population,3);assert.equal(result.rows[0].max,20);assert.equal(result.rows[0].score0,100);assert.equal(result.rows[0].score2,0);assert.equal(result.rows[3].score0,50);assert.equal(normalizedProfiles(rows.slice(0,2),axes,'name'),null);
});
