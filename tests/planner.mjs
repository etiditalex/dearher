import test from 'node:test'
import assert from 'node:assert/strict'
import book from '../app/book.json' with {type:'json'}
import {months,route,calendar} from '../app/planner.mjs'
test('All 69 pages are addressable',()=>{
 assert.equal(book.length,69)
 book.forEach((p,i)=>{assert.ok(p[0]);assert.equal(route('#'+i+'/0')[0],i)})
 assert.deepEqual(route('#-1/25'),[0,0])
})
test('Every monthly flow matches the source',()=>{
 months.forEach((p,m)=>{
 assert.equal(book[p][2],'Mon')
 assert.equal(book[p+2].length,7)
 for(let j=0;j<4;j++)assert.deepEqual(route('#'+(p+j)+'/0'),[p+j,m])
 assert.deepEqual(calendar(m).map(d=>String(d.day)),book[p].slice(9,-1))
 })
 assert.equal(calendar(0)[0].col,5)
 assert.equal(months.flatMap((_,i)=>calendar(i)).length,365)
})
