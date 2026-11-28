'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {randomUUID}=require('node:crypto');

const directory=fs.mkdtempSync(path.join(os.tmpdir(),'botforge-export-'));
process.env.BOTFORGE_DATA_FILE=path.join(directory,'db.json');
delete process.env.DATABASE_URL;
const store=require('../server/store');

test.after(async()=>{
 await store.close();
 fs.rmSync(directory,{recursive:true,force:true});
});

test('store account export gathers only the account-owned records',async()=>{
 const ownerId=randomUUID(),otherId=randomUUID(),botId=randomUUID(),otherBotId=randomUUID();
 await store.insertAsync('users',{id:ownerId,email:'owner@example.test',passwordHash:'must-not-export'});
 await store.insertAsync('users',{id:otherId,email:'other@example.test'});
 await store.insertAsync('bots',{id:botId,ownerId,name:'Owned'});
 await store.insertAsync('bots',{id:otherBotId,ownerId:otherId,name:'Other'});
 await store.insertAsync('botVersions',{id:randomUUID(),botId,ownerId,version:1});
 await store.insertAsync('botVersions',{id:randomUUID(),botId:otherBotId,ownerId:otherId,version:1});
 await store.insertAsync('documents',{id:randomUUID(),botId,ownerId,filename:'owned.txt'});
 await store.insertAsync('documents',{id:randomUUID(),botId:otherBotId,ownerId:otherId,filename:'other.txt'});
 await store.insertAsync('messages',{id:randomUUID(),botId,userId:ownerId,content:'Owner message'});
 await store.insertAsync('messages',{id:randomUUID(),botId,userId:otherId,content:'Visitor message'});
 await store.insertAsync('aiEngineerApprovals',{id:randomUUID(),actorId:ownerId,status:'approved'});
 await store.insertAsync('aiEngineerApprovals',{id:randomUUID(),actorId:otherId,status:'approved'});

 const result=await store.exportUserData(ownerId);
 assert.equal(result.account.email,'owner@example.test');
 assert.equal('passwordHash' in result.account,false);
 assert.deepEqual(result.data.bots.map(row=>row.id),[botId]);
 assert.equal(result.data.botVersions.length,1);
 assert.equal(result.data.documents.length,1);
 assert.equal(result.data.messages.length,1);
 assert.equal(result.data.messages[0].content,'Owner message');
 assert.equal(result.data.aiEngineerApprovals.length,1);
 assert.equal(await store.exportUserData(randomUUID()),null);
});
