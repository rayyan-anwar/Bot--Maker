'use strict';

const SECRET_FIELDS = new Set([
  'password', 'passwordhash', 'passwordresettokenhash', 'passwordresettoken',
  'accesstoken', 'refreshtoken', 'idtoken', 'token', 'accesstokenenvelope',
  'refreshtokenenvelope', 'codeverifier', 'codeverifierenvelope', 'ciphertext',
  'clientsecret', 'apikey', 'authorizationcode', 'authorization', 'cookie',
  'session', 'sessiontoken', 'jwt', 'state', 'statehash', 'oauthstate',
  'credential', 'credentials', 'webhooksecret', 'secretkey', 'privatekey',
  'signingkey', 'encryptionkey',
]);

function isSecretField(key) {
  const normalized = key.replace(/[^a-z0-9]/gi, '').toLowerCase();
  return SECRET_FIELDS.has(normalized)
    || normalized.endsWith('token')
    || normalized.endsWith('tokenenvelope')
    || normalized.endsWith('secret')
    || normalized.endsWith('password')
    || normalized.endsWith('privatekey')
    || normalized.includes('privatekey')
    || normalized.endsWith('apikey')
    || normalized.endsWith('credential')
    || normalized.startsWith('authorization')
    || normalized.endsWith('cookie');
}

function sanitizeExportValue(value) {
  if (Array.isArray(value)) return value.map(sanitizeExportValue);
  if (!value || typeof value !== 'object') return value;
  const output = {};
  for (const [key, item] of Object.entries(value)) {
    if (isSecretField(key)) continue;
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
    messages: rows('messages').filter(row => row.userId === userId),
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
    excluded: ['password hashes and reset tokens', 'access/refresh tokens, credentials and temporary OAuth state', 'platform-wide webhook and operational records'],
  };
}

module.exports = { buildAccountExport, sanitizeExportValue, isSecretField };
