import test from 'node:test'
import assert from 'node:assert/strict'
import {overview,user,review} from '../app/storage.mjs'
test('Supabase adapter selects public member fields and sends decisions to the restricted RPC',async t=>{
 process.env.DEARHER_STORAGE='supabase'
 process.env.SUPABASE_URL='https://test.invalid'
 process.env.SUPABASE_SERVICE_ROLE_KEY='sb_secret_fixture'
 let calls=[]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
 const u=new URL(url)
 calls.push(u.pathname)
 assert.equal(opts.cache,'no-store')
 assert.equal(opts.headers.apikey,'sb_secret_fixture')
 assert.equal(u.search.includes('password'),false)
 if(u.pathname.endsWith('dh_sessions')){
 assert.ok(!url.includes('original-cookie'))
 return Response.json([{expires:100,dh_users:{id:'1',plan:'free'}}])
 }
 if(u.pathname.endsWith('dh_review')){
 assert.deepEqual(JSON.parse(opts.body),{member_id:'1',decision:'premium',staff:'owner'})
 return Response.json(true)
 }
 if(u.pathname.endsWith('dh_users')&&u.searchParams.get('offset')==='0')return Response.json([{id:'1',plan:'pending'}])
 return Response.json([])
 })
 assert.equal((await user('original-cookie')).plan,'free')
 assert.equal((await overview()).members.length,1)
 assert.ok(await review('1','premium','owner'))
 assert.equal(calls.length,5)
})
