'use strict';

const SECRET_FIELDS = new Set([
  'passwordhash','passwordresettokenhash','passwordresettoken','accesstoken',
  'refreshtoken','accesstokenenvelope','refreshtokenenvelope','codeverifier','codeverifierenvelope','ciphertext',
  'codeverifierenvelope','clientsecret','apikey','authorizationcode','statehash',
  'webhooksecret','secretkey','privatekey'
]);

function sanitizeExportValue(value) {
  if (Array.isArray(value)) return value.map(sanitizeExportValue);
  if (!value || typeof value !== 'object') return value;
  const output = {};
  for (const [key, item] of Object.entries(value)) {
    const normalized = key.replace(/[^a-z0-9]/gi, '').toLowerCase();
    if (SECRET_FIELDS.has(normalized) || normalized.endsWith('tokenenvelope')) continue;
    output[key] = sanitizeExportValue(item);
  }
  return output;
}

function buildAccountExport(userId, collections, generatedAt = new Date().toISOString()) {
  if (typeof userId !== 'string' || !userId.trim()) throw new TypeError('A valid account ID is required.');
  if (!collections || typeof collections !== 'object' || Array.isArray(collections)) throw new TypeError('Account export collections are required.');
  const rows = name => Array.isArray(collections[name]) ? collections[name] : [];
  const account = rows('users').find(row => row.id === userId);
  if (!account) return null;
  const bots = rows('bots').filter(row => row.ownerId === userId);
  const botIds = new Set(bots.map(row => row.id));
  const owned = {
    bots,
    botVersions: rows('botVersions').filter(row => row.ownerId === userId || botIds.has(row.botId)),
    documents: rows('documents').filter(row => botIds.has(row.botId)),
    messages: rows('messages').filter(row => row.userId === userId || botIds.has(row.botId)),
    usage: rows('usage').filter(row => row.userId === userId),
    memory: rows('memory').filter(row => row.userId === userId),
    settings: rows('settings').filter(row => row.userId === userId),
    aiEngineerRuns: rows('aiEngineerRuns').filter(row => row.userId === userId),
    aiEngineerApprovals: rows('aiEngineerApprovals').filter(row => row.actorId === userId || row.userId === userId),
    socialConnections: rows('socialConnections').filter(row => row.userId === userId),
  };
  return {
    format: 'botforge-account-export-v1',
    generatedAt,
    account: sanitizeExportValue(account),
    data: sanitizeExportValue(owned),
    excluded: ['password hashes and reset tokens', 'encrypted social access/refresh tokens and temporary OAuth state', 'platform-wide webhook and operational records'],
  };
}

module.exports = { buildAccountExport, sanitizeExportValue };
