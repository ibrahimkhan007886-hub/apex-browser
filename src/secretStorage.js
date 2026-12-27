// Apex Browser - OS-level Secret Encryption via Electron safeStorage
const PREFIX = 'safeEnc:';

function encryptString(val, safeStorage) {
  if (!val || typeof val !== 'string') return val;
  if (val.startsWith(PREFIX)) return val;
  if (!safeStorage || typeof safeStorage.isEncryptionAvailable !== 'function' || !safeStorage.isEncryptionAvailable()) {
    return val;
  }
  const buf = safeStorage.encryptString(val);
  return PREFIX + buf.toString('base64');
}

function decryptString(val, safeStorage) {
  if (!val || typeof val !== 'string') return val;
  if (!val.startsWith(PREFIX)) return val;
  if (!safeStorage || typeof safeStorage.isEncryptionAvailable !== 'function' || !safeStorage.isEncryptionAvailable()) {
    return '';
  }
  try {
    const buf = Buffer.from(val.slice(PREFIX.length), 'base64');
    return safeStorage.decryptString(buf);
  } catch {
    return '';
  }
}

function transformProfileSecrets(profile, fn, safeStorage) {
  if (!profile || typeof profile !== 'object') return profile;
  const copy = { ...profile };
  for (const field of ['totpSecret', 'proxyRaw', 'backupProxyRaw', 'cookiesRaw']) {
    if (copy[field]) copy[field] = fn(copy[field], safeStorage);
  }
  if (copy.proxy && typeof copy.proxy === 'object') {
    copy.proxy = { ...copy.proxy };
    if (copy.proxy.password) copy.proxy.password = fn(copy.proxy.password, safeStorage);
  }
  if (copy.backupProxy && typeof copy.backupProxy === 'object') {
    copy.backupProxy = { ...copy.backupProxy };
    if (copy.backupProxy.password) copy.backupProxy.password = fn(copy.backupProxy.password, safeStorage);
  }
  return copy;
}

function encryptDbForDisk(db, safeStorage) {
  if (!db || typeof db !== 'object') return db;
  return {
    ...db,
    profiles: Array.isArray(db.profiles)
      ? db.profiles.map((p) => transformProfileSecrets(p, encryptString, safeStorage))
      : [],
    trash: Array.isArray(db.trash)
      ? db.trash.map((p) => transformProfileSecrets(p, encryptString, safeStorage))
      : []
  };
}

function decryptDbFromDisk(db, safeStorage) {
  if (!db || typeof db !== 'object') return db;
  return {
    ...db,
    profiles: Array.isArray(db.profiles)
      ? db.profiles.map((p) => transformProfileSecrets(p, decryptString, safeStorage))
      : [],
    trash: Array.isArray(db.trash)
      ? db.trash.map((p) => transformProfileSecrets(p, decryptString, safeStorage))
      : []
  };
}

module.exports = {
  encryptDbForDisk,
  decryptDbFromDisk
};
