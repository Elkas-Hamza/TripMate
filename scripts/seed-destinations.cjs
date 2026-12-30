const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const destinations = require('../src/data/destinations.json');

const ROOT = path.resolve(__dirname, '..');

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
}

function base64Url(value) {
  return Buffer.from(value).toString('base64url');
}

async function getAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const tokenUri = serviceAccount.token_uri || 'https://oauth2.googleapis.com/token';
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64Url(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: tokenUri,
      iat: now,
      exp: now + 3600,
    })
  );
  const unsignedToken = `${header}.${claims}`;
  const signature = crypto
    .sign('RSA-SHA256', Buffer.from(unsignedToken), serviceAccount.private_key)
    .toString('base64url');
  const assertion = `${unsignedToken}.${signature}`;

  const response = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error_description || result.error || 'Google OAuth token request failed');
  }
  return result.access_token;
}

function firestoreValue(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(firestoreValue) } };
  if (typeof value === 'object') {
    return {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(value).map(([key, item]) => [key, firestoreValue(item)])
        ),
      },
    };
  }
  throw new Error(`Unsupported seed value: ${String(value)}`);
}

async function main() {
  loadDotEnv();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (!projectId) {
    throw new Error('Missing EXPO_PUBLIC_FIREBASE_PROJECT_ID in .env.');
  }
  if (!credentialsPath) {
    throw new Error('Set GOOGLE_APPLICATION_CREDENTIALS to your downloaded service-account JSON file.');
  }

  const resolvedCredentialsPath = path.resolve(ROOT, credentialsPath);
  const serviceAccount = JSON.parse(fs.readFileSync(resolvedCredentialsPath, 'utf8'));
  if (!serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error('The service-account JSON must contain client_email and private_key.');
  }

  const accessToken = await getAccessToken(serviceAccount);
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:commit`;
  const writes = destinations.map((destination) => ({
    update: {
      name: `projects/${projectId}/databases/(default)/documents/destinations/${destination.id}`,
      fields: Object.fromEntries(
        Object.entries(destination).map(([key, value]) => [key, firestoreValue(value)])
      ),
    },
  }));

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message || 'Firestore seed failed.');
  }

  console.log(`Seeded ${destinations.length} destination documents in ${projectId}/destinations.`);
}

main().catch((error) => {
  console.error(`Destination seed failed: ${error.message}`);
  process.exitCode = 1;
});
