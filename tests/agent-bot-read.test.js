'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const store=require('../server/store');

const originalFindById=store.findByIdAsync;
const originalUpdate=store.updateByIdAsync;
const runId='a1234567-1234-4234-9234-123456789abc';
const botId='b1234567-1234-4234-9234-123456789abc';

function responseRecorder(){
 return {statusCode:200,body:null,status(code){this.statusCode=code;return this;},json(value){this.body=value;return this;}};
}

test.afterEach(()=>{
 store.findByIdAsync=originalFindById;
 store.updateByIdAsync=originalUpdate;
});

test('bot.read returns only bounded owner configuration and records execution',async()=>{
 const run={id:runId,kind:'agent-plan',userId:'owner-1',status:'approved',approvedToolIds:['bot.read'],toolExecutionHistory:[]};
 const bot={id:botId,ownerId:'owner-1',name:'Study Helper',description:'Study assistant',purpose:'Explain topics',audience:'Students',instructions:'Explain with examples.',provider:'openai',model:'gpt-test',isPublic:false,temperature:0.4,maxTokens:2048,responseStyle:'detailed',safetyMode:'strict',apiKey:'must-not-leak',secret:'must-not-leak'};
 store.findByIdAsync=async(collection,id)=>collection==='aiEngineerRuns'&&id===runId?run:collection==='bots'&&id===botId?bot:null;
 store.updateByIdAsync=async(collection,id,patch)=>({id,...patch});
 const {router}=require('../server/agents');
 const route=router.stack.find(layer=>layer.route?.path==='/:runId/tools/:toolId'&&layer.route.methods.post);
 const handler=route.route.stack.at(-1).handle;
 const res=responseRecorder();
 await handler({params:{runId,toolId:'bot.read'},user:{id:'owner-1'},body:{arguments:{botId}}},res,error=>{throw error;});
 assert.equal(res.statusCode,200);
 assert.equal(res.body.execution,'completed');
 assert.deepEqual(res.body.result.bot,{id:botId,name:'Study Helper',description:'Study assistant',purpose:'Explain topics',audience:'Students',instructions:'Explain with examples.',provider:'openai',model:'gpt-test',isPublic:false,temperature:0.4,maxTokens:2048,responseStyle:'detailed',safetyMode:'strict'});
 assert.equal(JSON.stringify(res.body).includes('must-not-leak'),false);
 assert.equal(res.body.history.length,1);
});

test('bot.read hides bots owned by another account',async()=>{
 const run={id:runId,kind:'agent-plan',userId:'owner-1',status:'approved',approvedToolIds:['bot.read'],toolExecutionHistory:[]};
 store.findByIdAsync=async(collection,id)=>collection==='aiEngineerRuns'&&id===runId?run:collection==='bots'&&id===botId?{id:botId,ownerId:'someone-else'}:null;
 const {router}=require('../server/agents');
 const handler=router.stack.find(layer=>layer.route?.path==='/:runId/tools/:toolId'&&layer.route.methods.post).route.stack.at(-1).handle;
 const res=responseRecorder();
 await handler({params:{runId,toolId:'bot.read'},user:{id:'owner-1'},body:{arguments:{botId}}},res,error=>{throw error;});
 assert.equal(res.statusCode,404);
 assert.deepEqual(res.body,{error:'Bot not found.'});
});

test('bot.read normalizes invalid stored settings to bounded defaults',async()=>{
 const run={id:runId,kind:'agent-plan',userId:'owner-1',status:'approved',approvedToolIds:['bot.read'],toolExecutionHistory:[]};
 const bot={id:botId,ownerId:'owner-1',name:'Legacy bot',temperature:99,maxTokens:999999,responseStyle:'<script>',safetyMode:'unsafe'};
 store.findByIdAsync=async(collection,id)=>collection==='aiEngineerRuns'&&id===runId?run:collection==='bots'&&id===botId?bot:null;
 store.updateByIdAsync=async(collection,id,patch)=>({id,...patch});
 const {router}=require('../server/agents');
 const handler=router.stack.find(layer=>layer.route?.path==='/:runId/tools/:toolId'&&layer.route.methods.post).route.stack.at(-1).handle;
 const res=responseRecorder();
 await handler({params:{runId,toolId:'bot.read'},user:{id:'owner-1'},body:{arguments:{botId}}},res,error=>{throw error;});
 assert.equal(res.statusCode,200);
 assert.equal(res.body.result.bot.temperature,0.7);
 assert.equal(res.body.result.bot.maxTokens,1024);
 assert.equal(res.body.result.bot.responseStyle,'balanced');
 assert.equal(res.body.result.bot.safetyMode,'standard');
});
