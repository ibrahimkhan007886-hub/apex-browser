const fs = require('fs');
const path = require('path');

const PUBLIC_MAX_PROFILES = 10;

/**
 * Resolves the active Apex Browser edition ("public" or "admin").
 * Env variable APEX_EDITION overrides config/edition.json for local testing.
 */
function getEditionConfig() {
  const envEdition = (process.env.APEX_EDITION || '').trim().toLowerCase();
  if (envEdition === 'public' || envEdition === 'admin') {
    return buildEditionInfo(envEdition);
  }

  const configPath = path.join(__dirname, '..', '..', 'config', 'edition.json');
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    const edition = parsed.edition === 'public' ? 'public' : 'admin';
    return buildEditionInfo(edition);
  } catch {
    return buildEditionInfo('admin');
  }
}

function buildEditionInfo(edition) {
  const isAdmin = edition === 'admin';
  return {
    edition,
    label: isAdmin ? 'Admin Edition' : 'Public Edition',
    maxProfiles: isAdmin ? null : PUBLIC_MAX_PROFILES,
    isUnlimited: isAdmin,
  };
}

module.exports = {
  PUBLIC_MAX_PROFILES,
  getEditionConfig,
  buildEditionInfo,
};
