const test=require('node:test');
const assert=require('node:assert/strict');
const {Client}=require('pg');

test('multi-scope AI budget reservation, settlement and release are atomic', {skip:!process.env.BOTFORGE_TEST_DATABASE_URL}, async()=>{
 const client=new Client({connectionString:process.env.BOTFORGE_TEST_DATABASE_URL});
 await client.connect();
 const ids=[];
 try{
  await client.query('BEGIN');
  for(const [type,key,limit] of [['global','multi-global',10],['user','multi-user',10],['model','multi-model',3]]){
   const row=await client.query(
    `INSERT INTO ai_budget_scopes(scope_type,scope_key,currency,limit_amount,window_start,window_end)
     VALUES($1,$2,'USD',$3,NOW()-INTERVAL '1 minute',NOW()+INTERVAL '1 hour') RETURNING id`,
    [type,key+'-'+Date.now(),limit]
   );
   ids.push(row.rows[0].id);
  }
  const key='multi-scope-'+Date.now(),args=[key,ids,'provider:model','price-v1',1000,500,2.5,null];
  const reserved=(await client.query(
   'SELECT botforge_reserve_ai_budget_scopes($1,$2::uuid[],$3,$4,$5,$6,$7,$8) AS id',args
  )).rows[0].id;
  const retry=(await client.query(
   'SELECT botforge_reserve_ai_budget_scopes($1,$2::uuid[],$3,$4,$5,$6,$7,$8) AS id',args
  )).rows[0].id;
  assert.equal(retry,reserved);
  const held=await client.query('SELECT reserved_amount FROM ai_budget_scopes WHERE id=ANY($1::uuid[])',[ids]);
  assert.deepEqual(held.rows.map(x=>Number(x.reserved_amount)).sort((a,b)=>a-b),[2.5,2.5,2.5]);
  await client.query('SELECT botforge_settle_ai_budget($1,$2,$3)',[reserved,1.75,'provider-request-multi']);
  const settled=await client.query('SELECT reserved_amount,spent_amount FROM ai_budget_scopes WHERE id=ANY($1::uuid[])',[ids]);
  assert.deepEqual(settled.rows.map(x=>[Number(x.reserved_amount),Number(x.spent_amount)]),[[0,1.75],[0,1.75],[0,1.75]]);
  await assert.rejects(client.query(
   'SELECT botforge_reserve_ai_budget_scopes($1,$2::uuid[],$3,$4,$5,$6,$7,$8)',
   [key,[ids[0]],'provider:model','price-v1',1000,500,2.5,null]
  ),/idempotency key reused with different reservation parameters/);

  const releaseKey='multi-release-'+Date.now();
  const releaseId=(await client.query(
   'SELECT botforge_reserve_ai_budget_scopes($1,$2::uuid[],$3,$4,$5,$6,$7,NULL) AS id',
   [releaseKey,ids,'provider:model','price-v1',100,100,1]
  )).rows[0].id;
  assert.equal((await client.query('SELECT botforge_release_ai_budget($1,FALSE) AS state',[releaseId])).rows[0].state,'released');
  const released=await client.query('SELECT reserved_amount,spent_amount FROM ai_budget_scopes WHERE id=ANY($1::uuid[])',[ids]);
  assert.deepEqual(released.rows.map(x=>[Number(x.reserved_amount),Number(x.spent_amount)]),[[0,1.75],[0,1.75],[0,1.75]]);
  await client.query('ROLLBACK');
 }catch(error){try{await client.query('ROLLBACK');}catch{}throw error;}
 finally{await client.end();}
});

test('multi-scope reservation rejects if any individual budget is exceeded', {skip:!process.env.BOTFORGE_TEST_DATABASE_URL}, async()=>{
 const client=new Client({connectionString:process.env.BOTFORGE_TEST_DATABASE_URL});
 await client.connect();const ids=[];
 try{
  await client.query('BEGIN');
  for(const [type,key,limit] of [['global','limit-global',20],['user','limit-user',1]]){
   const row=await client.query(
    `INSERT INTO ai_budget_scopes(scope_type,scope_key,currency,limit_amount,window_start,window_end)
     VALUES($1,$2,'USD',$3,NOW()-INTERVAL '1 minute',NOW()+INTERVAL '1 hour') RETURNING id`,
    [type,key+'-'+Date.now(),limit]
   );ids.push(row.rows[0].id);
  }
  await assert.rejects(client.query(
   'SELECT botforge_reserve_ai_budget_scopes($1,$2::uuid[],$3,$4,$5,$6,$7,NULL)',
   ['must-fail-'+Date.now(),ids,'provider:model','price-v1',100,100,2]
  ),/AI budget limit exceeded/);
  const rows=await client.query('SELECT reserved_amount FROM ai_budget_scopes WHERE id=ANY($1::uuid[])',[ids]);
  assert.deepEqual(rows.rows.map(x=>Number(x.reserved_amount)),[0,0]);
  await client.query('ROLLBACK');
 }catch(error){try{await client.query('ROLLBACK');}catch{}throw error;}
 finally{await client.end();}
});
