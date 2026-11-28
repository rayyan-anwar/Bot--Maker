const store=require('./store');const plans=require('./plans');const {reserveEstimate,estimateCost}=require('./usage-cost-estimator');const {v4:uuidv4}=require('uuid');
function dayKey(d=new Date()){return d.toISOString().slice(0,10);}
async function getDailyUsage(userId,date=new Date()){return (await store.usageStats(userId,dayKey(date))).used;}
async function assertCanSend(userId){const user=await store.findByIdAsync('users',userId);if(!user)throw new Error('Account not found.');const limit=plans.getDailyLimit(user),slot=await store.reserveUsageSlot(userId,limit,dayKey());return {...slot,limit,plan:plans.getPlanName(user)};}
async function releaseReservation(reservationId){await store.releaseUsageSlot(reservationId);}
async function recordUsage({userId,botId,provider,model,inputTokens=0,outputTokens=0,reservationId}){for(const [name,value] of [['inputTokens',inputTokens],['outputTokens',outputTokens]])if(!Number.isSafeInteger(value)||value<0)throw new TypeError(name+' must be a non-negative safe integer.');const record={id:require('crypto').randomUUID(),userId,botId,provider,model,inputTokens,outputTokens,day:dayKey(),createdAt:new Date().toISOString()};await store.commitUsageRecord(record,reservationId);return record;}
function configuredBudgetScopeIds(){
 const configured=String(process.env.BOTFORGE_AI_BUDGET_SCOPE_IDS||process.env.BOTFORGE_AI_BUDGET_SCOPE_ID||'').trim();
 const ids=configured.split(',').map(value=>value.trim()).filter(Boolean);
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 if(!ids.length||ids.some(id=>!uuid.test(id))||new Set(ids).size!==ids.length)throw Object.assign(new Error('AI budget scope IDs are not configured correctly.'),{status:503});
 return ids;
}
async function resolveBudgetScopeIds({userId,provider,model,currency}){
 const configuredIds=configuredBudgetScopeIds();
 const configured=await store.query('SELECT id,scope_type,currency FROM ai_budget_scopes WHERE id=ANY($1::uuid[])',[configuredIds]);
 if(configured.rowCount!==configuredIds.length)throw Object.assign(new Error('One or more configured AI budget scopes do not exist.'),{status:503});
 if(configured.rows.some(row=>row.scope_type!=='global'))throw Object.assign(new Error('Configured base AI budget scopes must be global scopes.'),{status:503});
 const scopes=configured.rows.slice();
 if(userId){
  const [users,models]=await Promise.all([
   store.query("SELECT id,currency FROM ai_budget_scopes WHERE scope_type='user' AND scope_key=$1 AND currency=$2 AND window_start<=NOW() AND window_end>NOW()",[String(userId),currency]),
   store.query("SELECT id,currency FROM ai_budget_scopes WHERE scope_type='model' AND scope_key=$1 AND currency=$2 AND window_start<=NOW() AND window_end>NOW()",[provider+':'+model,currency])
  ]);
  if(users.rowCount===1&&models.rowCount===1)scopes.push(users.rows[0],models.rows[0]);
  else if(users.rowCount!==0||models.rowCount!==0)throw Object.assign(new Error('Exactly one active user and model AI budget scope must be configured for multi-scope enforcement.'),{status:503});
 }
 if(scopes.some(row=>row.currency.trim()!==currency))throw Object.assign(new Error('AI pricing currency does not match every configured budget scope.'),{status:503});
 const ids=scopes.map(row=>row.id);
 if(new Set(ids).size!==ids.length)throw Object.assign(new Error('AI budget scope configuration contains duplicate IDs.'),{status:503});
 return ids;
}
async function reserveAiBudget({userId,provider,model,system,messages,maxTokens=1024}){
 if(process.env.BOTFORGE_AI_BUDGET_ENABLED!=='true')return null;
 if(!store.isPostgres())throw Object.assign(new Error('AI budget enforcement requires PostgreSQL storage.'),{status:503});
 const scopeIds=configuredBudgetScopeIds();
 let pricingMap;
 try{pricingMap=JSON.parse(process.env.BOTFORGE_AI_PRICING_JSON||'{}');}catch(_){throw Object.assign(new Error('AI model pricing configuration is invalid.'),{status:503});}
 const modelId=String(model||'').trim();
 const pricing=pricingMap[provider+':'+modelId];
 if(!pricing)throw Object.assign(new Error('Pricing is not configured for the selected AI model. Request blocked.'),{status:503});
 const normalizedCurrency=String(pricing.currency||'USD').trim().toUpperCase();
 const scopeIds=await resolveBudgetScopeIds({userId,provider,model:modelId,currency:normalizedCurrency});
 const inputTokenCap=[system,...(messages||[]).map(m=>m.content||'')].reduce((n,value)=>n+String(value).length,0)*4;
 if(!Number.isSafeInteger(inputTokenCap)||!Number.isSafeInteger(maxTokens)||maxTokens<1||maxTokens>32768)throw Object.assign(new Error('AI request token allowance is invalid.'),{status:400});
 const estimate=reserveEstimate({maxInputTokens:inputTokenCap,maxOutputTokens:maxTokens,pricing});
 if(!estimate.known||!Number.isFinite(estimate.cost))throw Object.assign(new Error('AI request cost cannot be estimated safely. Request blocked.'),{status:503});
 const requestKey=uuidv4(),expiresAt=new Date(Date.now()+15*60*1000).toISOString();
 const result=await store.query('SELECT botforge_reserve_ai_budget_scopes($1,$2::uuid[],$3,$4,$5,$6,$7::numeric,$8::timestamptz) AS id',
  [requestKey,scopeIds,provider+':'+modelId,pricing.version,inputTokenCap,maxTokens,estimate.cost,expiresAt]);
 return {reservationId:result.rows[0].id,requestKey,scopeIds,scopeId:scopeIds[0],provider,model:modelId,pricing,maxTokens};
}
async function settleAiBudget(reservation,result){
 if(!reservation)return null;
 if(reservation.provider!=='mock'&&(!Number.isSafeInteger(result.inputTokens)||result.inputTokens<=0||!Number.isSafeInteger(result.outputTokens)||result.outputTokens<=0))throw new Error('Provider token usage is missing or invalid; budget reservation retained for reconciliation.');
 const actual=estimateCost({inputTokens:result.inputTokens,outputTokens:result.outputTokens,pricing:reservation.pricing});
 if(!actual.known)throw new Error('Actual AI usage could not be priced; budget reservation remains open for reconciliation.');
 const settled=await store.query('SELECT botforge_settle_ai_budget($1::uuid,$2::numeric,$3) AS state',
  [reservation.reservationId,actual.cost,result.providerRequestId||null]);
 return settled.rows[0].state;
}
async function releaseAiBudget(reservation){
 if(!reservation)return null;
 const released=await store.query('SELECT botforge_release_ai_budget($1::uuid,FALSE) AS state',[reservation.reservationId]);
 return released.rows[0].state;
}
async function usageSummary(userId){const user=await store.findByIdAsync('users',userId);if(!user)throw new Error('Account not found.');const stats=await store.usageStats(userId,dayKey()),limit=plans.getDailyLimit(user);return {plan:plans.getPlanName(user),used:stats.used,limit,remaining:Math.max(0,limit-stats.used-stats.pending),pending:stats.pending,resetAt:new Date(new Date().setUTCHours(24,0,0,0)).toISOString()};}
module.exports={assertCanSend,releaseReservation,recordUsage,usageSummary,reserveAiBudget,settleAiBudget,releaseAiBudget,configuredBudgetScopeIds,resolveBudgetScopeIds};
