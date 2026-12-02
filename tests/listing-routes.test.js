const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');

test('administrator-only bot and document listing routes require the configured admin account',async(t)=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'botforge-listing-'));
 process.env.JWT_SECRET='test-only-secret-with-at-least-thirty-two-characters';
 process.env.BOTFORGE_ADMIN_EMAIL='listing-test@example.com';
 process.env.BOTFORGE_DATA_FILE=path.join(dir,'db.json');
 const {start,shutdown}=require('../server/index');
 const server=await start(0,'127.0.0.1');
 t.after(async()=>{await shutdown();fs.rmSync(dir,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+server.address().port;
 const bcrypt=require('bcryptjs'),{v4:uuidv4}=require('uuid'),store=require('../server/store');
 await store.insertAsync('users',{id:uuidv4(),email:'listing-test@example.com',name:'Admin',passwordHash:await bcrypt.hash('a-secure-admin-password-123',12),createdAt:new Date().toISOString()});
 const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'listing-test@example.com',password:'a-secure-admin-password-123'})});
 assert.equal(login.status,200);
 const cookie=(login.headers.get('set-cookie')||'').split(';')[0];
 const created=await fetch(base+'/api/bots',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({name:'Test bot',instructions:'Answer clearly.',isPublic:true})});
 assert.equal(created.status,201);
 const bot=(await created.json()).bot;
 const mine=await fetch(base+'/api/bots/mine',{headers:{cookie}});
 assert.equal(mine.status,200);
 assert.equal((await mine.json()).bots[0].id,bot.id);
 const shared=await fetch(base+'/api/bots/public',{headers:{cookie}});
 assert.equal(shared.status,200);
 assert.deepEqual((await shared.json()).bots,[]); // Owners do not see their own bots in the public discovery feed.
 const history=await fetch(base+'/api/chat/'+bot.id+'/messages',{headers:{cookie}});
 assert.equal(history.status,200);
 assert.deepEqual((await history.json()).messages,[]);
 const docs=await fetch(base+'/api/documents/'+bot.id,{headers:{cookie}});
 assert.equal(docs.status,200);
 assert.deepEqual((await docs.json()).documents,[]);

 // A second account may view a public bot's safe metadata, but never its
 // private instructions or owner-only mutation endpoints.
 await store.insertAsync('users',{id:uuidv4(),email:'visitor@example.com',name:'Visitor',passwordHash:await bcrypt.hash('visitor-password-123',10),createdAt:new Date().toISOString()});
 const visitorLogin=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'visitor@example.com',password:'visitor-password-123'})});
 assert.equal(visitorLogin.status,200);
 const visitorCookie=(visitorLogin.headers.get('set-cookie')||'').split(';')[0];
 const ownerMemory={id:uuidv4(),userId:(await store.findManyAsync('users',{email:'listing-test@example.com'}))[0].id,botId:bot.id,content:'Owner-only memory note',kind:'manual',createdAt:new Date().toISOString()};
 const ownerProfileMemory={id:uuidv4(),userId:ownerMemory.userId,botId:null,content:'Owner-only personal preference',kind:'profile',createdAt:new Date().toISOString()};
 const ownerMessage={id:uuidv4(),userId:ownerMemory.userId,botId:bot.id,role:'user',content:'Owner-only conversation text',createdAt:new Date().toISOString()};
 await store.insertAsync('memory',ownerMemory);await store.insertAsync('memory',ownerProfileMemory);await store.insertAsync('messages',ownerMessage);
 const visitorMemory=await fetch(base+'/api/chat/'+bot.id+'/memory',{headers:{cookie:visitorCookie}});
 assert.equal(visitorMemory.status,200);
 assert.deepEqual((await visitorMemory.json()).memories,[],'public bot access must not expose another account memory');
 const visitorEditOwnerMemory=await fetch(base+'/api/chat/'+bot.id+'/memory/'+ownerMemory.id,{method:'PATCH',headers:{cookie:visitorCookie,'content-type':'application/json'},body:JSON.stringify({content:'Attempted takeover'})});
 assert.equal(visitorEditOwnerMemory.status,404,'a public-bot visitor must not edit the owner memory');
 const visitorDeleteOwnerMemory=await fetch(base+'/api/chat/'+bot.id+'/memory/'+ownerMemory.id,{method:'DELETE',headers:{cookie:visitorCookie}});
 assert.equal(visitorDeleteOwnerMemory.status,404,'a public-bot visitor must not delete the owner memory');
 const visitorDeleteOwnerProfile=await fetch(base+'/api/chat/memory/me/'+ownerProfileMemory.id,{method:'DELETE',headers:{cookie:visitorCookie}});
 assert.equal(visitorDeleteOwnerProfile.status,404,'personal memory deletion must remain account-scoped');
 const visitorHistory=await fetch(base+'/api/chat/'+bot.id+'/messages',{headers:{cookie:visitorCookie}});
 assert.equal(visitorHistory.status,200);
 assert.deepEqual((await visitorHistory.json()).messages,[],'public bot access must not expose another account conversation');
 const visitorProfileMemory=await fetch(base+'/api/chat/memory/me',{headers:{cookie:visitorCookie}});
 assert.equal(visitorProfileMemory.status,200);
 assert.deepEqual((await visitorProfileMemory.json()).memories,[],'personal memory must remain account-scoped');
 const savedVisitorMemory=await fetch(base+'/api/chat/'+bot.id+'/memory',{method:'POST',headers:{cookie:visitorCookie,'content-type':'application/json'},body:JSON.stringify({content:'Visitor-only note'})});
 assert.equal(savedVisitorMemory.status,201);
 assert.equal((await store.findManyAsync('memory',{userId:ownerMemory.userId})).length,2,'visitor memory writes must not alter the bot owner account');
 await store.updateByIdAsync('bots',bot.id,{apiKey:'private-api-key',providerApiKey:'provider-secret',secret:'private-secret',systemPrompt:'internal system prompt',internalNotes:'owner-only notes'});
 const publicDetail=await fetch(base+'/api/bots/'+bot.id,{headers:{cookie:visitorCookie}});
 assert.equal(publicDetail.status,200);
 const publicPayload=(await publicDetail.json()).bot;
 assert.equal(publicPayload.name,'Test bot');
 for(const field of ['instructions','ownerId','apiKey','providerApiKey','secret','systemPrompt','internalNotes'])assert.equal(Object.hasOwn(publicPayload,field),false,field);
 const documentId=uuidv4();
 await store.insertAsync('documents',{id:documentId,botId:bot.id,filename:'private-knowledge.txt',chunks:[{id:uuidv4(),text:'Confidential knowledge base content.'}],createdAt:new Date().toISOString()});
 const visitorDocuments=await fetch(base+'/api/documents/'+bot.id,{headers:{cookie:visitorCookie}});
 assert.equal(visitorDocuments.status,403);
 const visitorReindex=await fetch(base+'/api/documents/'+bot.id+'/'+documentId+'/reindex',{method:'POST',headers:{cookie:visitorCookie}});
 assert.equal(visitorReindex.status,403);
 const visitorDocumentDelete=await fetch(base+'/api/documents/'+bot.id+'/'+documentId,{method:'DELETE',headers:{cookie:visitorCookie}});
 assert.equal(visitorDocumentDelete.status,403);
 assert.ok(await store.findByIdAsync('documents',documentId),'public visitor must not delete owner knowledge');
 const visitorEdit=await fetch(base+'/api/bots/'+bot.id,{method:'PUT',headers:{cookie:visitorCookie,'content-type':'application/json'},body:JSON.stringify({name:'Hijacked'})});
 assert.equal(visitorEdit.status,403);
 const visitorDelete=await fetch(base+'/api/bots/'+bot.id,{method:'DELETE',headers:{cookie:visitorCookie}});
 assert.equal(visitorDelete.status,403);
 const privateBot=await fetch(base+'/api/bots',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({name:'Private bot',instructions:'Never expose these instructions.',isPublic:false})});
 assert.equal(privateBot.status,201);
 const privateId=(await privateBot.json()).bot.id;
 const privateDetail=await fetch(base+'/api/bots/'+privateId,{headers:{cookie:visitorCookie}});
 assert.equal(privateDetail.status,403);
 const publicList=await fetch(base+'/api/bots/public',{headers:{cookie:visitorCookie}});
 assert.equal(publicList.status,200);
 const listed=(await publicList.json()).bots;
 assert.deepEqual(listed.map(item=>item.id),[bot.id]);
 assert.equal(JSON.stringify(listed).includes('provider-secret'),false);
 assert.equal(JSON.stringify(listed).includes('Confidential knowledge base content.'),false);
});


test('bot edits create immutable versions and owner can restore an earlier version',async(t)=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'botforge-versions-'));
 process.env.NODE_ENV='test';
 process.env.JWT_SECRET='version-test-secret-with-at-least-thirty-two-characters';
 process.env.BOTFORGE_ADMIN_EMAIL='versions@example.test';
 process.env.BOTFORGE_DATA_FILE=path.join(dir,'db.json');
 const {start,shutdown}=require('../server/index');
 const server=await start(0,'127.0.0.1');
 t.after(async()=>{await shutdown();fs.rmSync(dir,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+server.address().port;
 const bcrypt=require('bcryptjs'),{v4:uuidv4}=require('uuid'),store=require('../server/store');
 await store.insertAsync('users',{id:uuidv4(),email:'versions@example.test',name:'Versions',passwordHash:await bcrypt.hash('version-password-123',10),createdAt:new Date().toISOString()});
 const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'versions@example.test',password:'version-password-123'})});
 assert.equal(login.status,200);const cookie=(login.headers.get('set-cookie')||'').split(';')[0];
 const created=await fetch(base+'/api/bots',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({name:'First name',instructions:'First instructions'})});
 assert.equal(created.status,201);const bot=(await created.json()).bot;
 const edited=await fetch(base+'/api/bots/'+bot.id,{method:'PUT',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({name:'Second name'})});
 assert.equal(edited.status,200);assert.equal((await edited.json()).bot.version,2);
 const history=await fetch(base+'/api/bots/'+bot.id+'/versions',{headers:{cookie}});
 assert.equal(history.status,200);assert.deepEqual((await history.json()).versions.map(v=>v.version),[2,1]);
 const restored=await fetch(base+'/api/bots/'+bot.id+'/versions/1/restore',{method:'POST',headers:{cookie}});
 assert.equal(restored.status,200);const result=(await restored.json());
 assert.equal(result.bot.name,'First name');assert.equal(result.bot.version,3);assert.equal(result.restoredFrom,1);
 const latest=await fetch(base+'/api/bots/'+bot.id+'/versions',{headers:{cookie}});
 assert.deepEqual((await latest.json()).versions.map(v=>v.version),[3,2,1]);
});

test('deleting a bot also removes its version history',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'botforge-version-delete-'));
 process.env.BOTFORGE_DATA_FILE=path.join(dir,'db.json');
 const store=require('../server/store');
 const {v4:uuidv4}=require('uuid');
 const botId=uuidv4(),ownerId=uuidv4(),now=new Date().toISOString();
 try{
  await store.insertAsync('bots',{id:botId,ownerId,name:'Delete me',instructions:'Test',createdAt:now});
  const otherBotId=uuidv4();
  await store.insertAsync('bots',{id:otherBotId,ownerId,name:'Keep me',instructions:'Test',createdAt:now});
  await store.insertAsync('botVersions',{id:uuidv4(),botId,ownerId,version:1,snapshot:{name:'Delete me'},createdAt:now});
  await store.insertAsync('documents',{id:uuidv4(),botId,filename:'delete.txt',chunks:[],createdAt:now});
  await store.insertAsync('messages',{id:uuidv4(),botId,userId:ownerId,role:'user',content:'delete this',createdAt:now});
  await store.insertAsync('memory',{id:uuidv4(),botId,userId:ownerId,content:'delete this',kind:'manual',createdAt:now});
  await store.insertAsync('usage',{id:uuidv4(),botId,userId:ownerId,provider:'mock',model:'mock',inputTokens:0,outputTokens:0,createdAt:now});
  await store.insertAsync('documents',{id:uuidv4(),botId:otherBotId,filename:'keep.txt',chunks:[],createdAt:now});
  assert.equal((await store.findManyAsync('botVersions',{botId})).length,1);
  assert.equal(await store.deleteBotAndData(botId),true);
  for(const collection of ['botVersions','documents','messages','memory','usage'])assert.deepEqual(await store.findManyAsync(collection,{botId}),[],collection+' should be removed with the bot');
  assert.ok(await store.findByIdAsync('bots',otherBotId),'deleting one bot must preserve another bot owned by the same account');
  assert.equal((await store.findManyAsync('documents',{botId:otherBotId})).length,1);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});


test('bot publishing and unpublishing is owner-only, validated, and versioned',async(t)=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'botforge-publish-'));
 process.env.NODE_ENV='test';process.env.JWT_SECRET='publish-test-secret-with-at-least-thirty-two-characters';
 process.env.BOTFORGE_ADMIN_EMAIL='publisher@example.test';process.env.BOTFORGE_DATA_FILE=path.join(dir,'db.json');delete process.env.DATABASE_URL;
 const {start,shutdown}=require('../server/index'),server=await start(0,'127.0.0.1');
 t.after(async()=>{await shutdown();fs.rmSync(dir,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+server.address().port,bcrypt=require('bcryptjs'),{v4:uuidv4}=require('uuid'),store=require('../server/store');
 for(const [email,password] of [['publisher@example.test','publisher-password-123'],['outsider@example.test','outsider-password-123']])await store.insertAsync('users',{id:uuidv4(),email,name:email,passwordHash:await bcrypt.hash(password,10),createdAt:new Date().toISOString()});
 async function login(email,password){const r=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});assert.equal(r.status,200);return (r.headers.get('set-cookie')||'').split(';')[0];}
 const owner=await login('publisher@example.test','publisher-password-123'),outsider=await login('outsider@example.test','outsider-password-123');
 const created=await fetch(base+'/api/bots',{method:'POST',headers:{cookie:owner,'content-type':'application/json'},body:JSON.stringify({name:'Publishable bot',instructions:'Answer clearly.'})});
 assert.equal(created.status,201);const bot=(await created.json()).bot;
 const denied=await fetch(base+'/api/bots/'+bot.id+'/publish',{method:'POST',headers:{cookie:outsider}});
 assert.equal(denied.status,403);
 const published=await fetch(base+'/api/bots/'+bot.id+'/publish',{method:'POST',headers:{cookie:owner}});
 assert.equal(published.status,200);assert.equal((await published.json()).published,true);
 const publicDetail=await fetch(base+'/api/bots/'+bot.id,{headers:{cookie:outsider}});
 assert.equal(publicDetail.status,200);assert.equal((await publicDetail.json()).bot.isPublic,true);
 const history=await fetch(base+'/api/bots/'+bot.id+'/versions',{headers:{cookie:owner}});
 assert.deepEqual((await history.json()).versions.map(v=>v.version),[2,1]);
 const unpublished=await fetch(base+'/api/bots/'+bot.id+'/unpublish',{method:'POST',headers:{cookie:owner}});
 assert.equal(unpublished.status,200);assert.equal((await unpublished.json()).published,false);
 const hidden=await fetch(base+'/api/bots/'+bot.id,{headers:{cookie:outsider}});
 assert.equal(hidden.status,403);
 const finalHistory=await fetch(base+'/api/bots/'+bot.id+'/versions',{headers:{cookie:owner}});
 assert.deepEqual((await finalHistory.json()).versions.map(v=>v.version),[3,2,1]);
});
