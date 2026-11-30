import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os'; import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createSyncServer, mergePayloads } from './sync-server.mjs';

const tx=(id,updatedAt,deletedAt=null)=>({id,type:'expense',amountCents:100,categoryId:'c',date:'2026-11-30',note:'',createdAt:updatedAt,updatedAt,deletedAt,deviceId:'d'});
const payload=(transactions=[])=>({schemaVersion:1,exportedAt:'2026-11-30T00:00:00Z',deviceId:'d',transactions,categories:[]});
const dirs=[];
afterEach(async()=>{await Promise.all(dirs.splice(0).map(d=>rm(d,{recursive:true,force:true})))});
function call(server,{method='GET',url='/health',headers={},body=''}={}){return new Promise(resolve=>{const req=new EventEmitter();Object.assign(req,{method,url,headers,setEncoding(){},destroy(){}});const responseHeaders={};const res={statusCode:200,writableEnded:false,setHeader(k,v){responseHeaders[k.toLowerCase()]=String(v)},writeHead(status,values={}){this.statusCode=status;for(const [k,v] of Object.entries(values))this.setHeader(k,v)},end(value=''){this.writableEnded=true;resolve({status:this.statusCode,headers:responseHeaders,body:String(value)})}};server.emit('request',req,res);queueMicrotask(()=>{if(body)req.emit('data',body);req.emit('end')})})}
describe('sync server',()=>{
  it('服务端 LWW 合并保留墓碑',()=>{const result=mergePayloads(payload([tx('x','2026-01-01T00:00:00Z')]),payload([tx('x','2026-01-02T00:00:00Z','deleted'),tx('y','2026-01-01T00:00:00Z')]));expect(result.payload.transactions).toHaveLength(2);expect(result.payload.transactions[0].deletedAt).toBe('deleted')});
  it('响应 health、鉴权、CORS 和同步接口并持久化',async()=>{const dir=await mkdtemp(path.join(os.tmpdir(),'ledger-'));dirs.push(dir);const file=path.join(dir,'data.json');const server=createSyncServer({dataFile:file,secret:'s'});
    expect((await call(server)).status).toBe(401);const headers={authorization:'Bearer s'};const health=await call(server,{headers});expect(health.status).toBe(200);expect(health.headers['access-control-allow-origin']).toBe('*');
    const post=await call(server,{method:'POST',url:'/api/sync',headers,body:JSON.stringify(payload([tx('x','2026-01-01T00:00:00Z')]))});expect(post.status).toBe(200);expect(JSON.parse(post.body).stats.txAdded).toBe(1);
    const get=await call(server,{url:'/api/sync',headers});expect(JSON.parse(get.body).transactions).toHaveLength(1);expect(JSON.parse(await readFile(file,'utf8')).transactions).toHaveLength(1);
  });
  it('拒绝非法载荷',async()=>{const dir=await mkdtemp(path.join(os.tmpdir(),'ledger-'));dirs.push(dir);const server=createSyncServer({dataFile:path.join(dir,'data.json')});const res=await call(server,{method:'POST',url:'/api/sync',body:'{}'});expect(res.status).toBe(400)});
});
