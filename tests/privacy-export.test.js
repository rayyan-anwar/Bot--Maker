const test=require('node:test');
const assert=require('node:assert/strict');
const {buildAccountExport,sanitizeExportValue}=require('../server/privacy-export');

test('account export includes only the authenticated owner data and removes credentials',()=>{
 const owner='owner-1',other='owner-2';
 const result=buildAccountExport(owner,{
  users:[{id:owner,email:'owner@example.test',name:'Owner',passwordHash:'hash',passwordResetTokenHash:'reset',oauthProviders:{google:'subject-1'}},{id:other,email:'other@example.test',passwordHash:'other-hash'}],
  bots:[{id:'bot-a',ownerId:owner,name:'Owned bot'},{id:'bot-b',ownerId:other,name:'Other bot'}],
  botVersions:[{id:'version-a',botId:'bot-a',ownerId:owner},{id:'version-b',botId:'bot-b',ownerId:other}],
  documents:[{id:'doc-a',botId:'bot-a',filename:'private.txt'},{id:'doc-b',botId:'bot-b',filename:'other.txt'}],
  messages:[{id:'message-a',botId:'bot-a',userId:owner,content:'My chat'},{id:'message-b',botId:'bot-b',userId:other,content:'Other chat'},{id:'visitor-message',botId:'bot-a',userId:'visitor-1',content:'Visitor private chat'}],
  usage:[{id:'usage-a',userId:owner},{id:'usage-b',userId:other}],
  memory:[{id:'memory-a',userId:owner,content:'My preference'},{id:'memory-b',userId:other,content:'Other preference'}],
  settings:[{id:'setting-a',userId:owner,value:'dark'}],
  aiEngineerRuns:[{id:'run-a',userId:owner},{id:'run-b',userId:other}],
  aiEngineerApprovals:[{id:'approval-a',actorId:owner},{id:'approval-b',actorId:other}],
  socialConnections:[{id:'social-a',userId:owner,platform:'youtube',accessTokenEnvelope:{ciphertext:'encrypted'},refreshTokenEnvelope:{ciphertext:'encrypted'},displayName:'My channel'}],
 });
 assert.equal(result.format,'botforge-account-export-v1');
 assert.equal(result.account.email,'owner@example.test');
 assert.equal('passwordHash' in result.account,false);
 assert.equal('passwordResetTokenHash' in result.account,false);
 assert.deepEqual(result.data.bots.map(x=>x.id),['bot-a']);
 assert.deepEqual(result.data.botVersions.map(x=>x.id),['version-a']);
 assert.deepEqual(result.data.documents.map(x=>x.id),['doc-a']);
 assert.deepEqual(result.data.messages.map(x=>x.id),['message-a']);
 assert.deepEqual(result.data.usage.map(x=>x.id),['usage-a']);
 assert.deepEqual(result.data.memory.map(x=>x.id),['memory-a']);
 assert.deepEqual(result.data.aiEngineerRuns.map(x=>x.id),['run-a']);
 assert.deepEqual(result.data.aiEngineerApprovals.map(x=>x.id),['approval-a']);
 assert.equal(result.data.socialConnections[0].displayName,'My channel');
 assert.equal('accessTokenEnvelope' in result.data.socialConnections[0],false);
 assert.equal('refreshTokenEnvelope' in result.data.socialConnections[0],false);
});

test('nested and alternate-case credential fields are removed from exports',()=>{
 const clean=sanitizeExportValue({
  displayName:'Safe metadata',
  oauth:{access_token:'access',refreshToken:'refresh',client_secret:'secret',code_verifier:'verifier'},
  headers:{Authorization:'Bearer secret',Cookie:'session=secret',authorizationHeader:'Bearer another-secret'},
  runtime:{sessionId:'not-a-secret-id',jwt:'signed-token',apiKey:'key',signing_key:'key'},
  keyMaterial:{privateKeyPem:'private-key',private_key_envelope:'encrypted-private-key'},
  integration:{apiCredential:'credential-value'},
  nested:[{provider:'youtube',providerAccessTokenEnvelope:{ciphertext:'encrypted'},tokenExpiresAt:'2030-01-01'}],
 });
 assert.deepEqual(clean,{
  displayName:'Safe metadata',
  oauth:{},
  headers:{},
  runtime:{sessionId:'not-a-secret-id'},
  keyMaterial:{},
  integration:{},
  nested:[{provider:'youtube',tokenExpiresAt:'2030-01-01'}],
 });
});

test('account export returns null for unknown account and rejects invalid input',()=>{
 assert.equal(buildAccountExport('missing',{users:[]}),null);
 assert.throws(()=>buildAccountExport('',{}),/valid account ID/);
});
