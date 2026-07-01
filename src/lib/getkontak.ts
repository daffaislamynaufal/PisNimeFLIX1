import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const CONFIG_FILE = path.join(process.cwd(), 'getkontak_config.json');
const LEGACY_CONFIG_FILE = path.join(process.cwd(), 'getkontak', 'config.json');

const HMAC_KEY = '793167597c4a25263656206b5469243e5f416c69385d2f7843716d4d4d5031242a29493846774a2c2a725f59554d2034683f40372b40233c3e2b772d65335657';

export interface GetkontakConfig {
  token: string;
  finalKey: string;
  adminUsername?: string;
  adminPassword?: string;
}

// In-memory session store (Token -> Expiration timestamp)
export const sessions = new Map<string, number>();

/**
 * Validates request authentication by checking admin_session cookie
 */
export function checkAuth(cookies: { get: (name: string) => { value: string } | undefined }): boolean {
  const sessionToken = cookies.get('admin_session')?.value;
  if (!sessionToken) return false;
  
  const expiry = sessions.get(sessionToken);
  if (expiry && Date.now() < expiry) {
    // Extend session lifetime (30 minutes)
    sessions.set(sessionToken, Date.now() + 30 * 60 * 1000);
    return true;
  } else {
    sessions.delete(sessionToken);
    return false;
  }
}


/**
 * Reads settings from getkontak_config.json.
 * Migrates from legacy getkontak/config.json if the new config does not exist yet.
 */
export function readConfig(): GetkontakConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, 'utf8');
      return JSON.parse(data);
    }
    
    // Check legacy file to migrate existing keys
    if (fs.existsSync(LEGACY_CONFIG_FILE)) {
      const data = fs.readFileSync(LEGACY_CONFIG_FILE, 'utf8');
      const parsed = JSON.parse(data);
      writeConfig(parsed); // Save to new path
      return parsed;
    }
  } catch (e: any) {
    console.error('Error reading getkontak config:', e.message);
  }
  
  // Default fallback credentials
  return { token: '', finalKey: '', adminUsername: 'admin', adminPassword: 'admin123' };
}

/**
 * Writes settings to getkontak_config.json
 */
export function writeConfig(config: GetkontakConfig): boolean {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (e: any) {
    console.error('Error writing getkontak config:', e.message);
    return false;
  }
}

/**
 * Get cipher algorithm and key buffer based on finalKey length
 */
function getCipher(finalKeyHex: string) {
  const key = Buffer.from(finalKeyHex, 'hex');
  const len = key.length;
  let algorithm = '';
  if (len === 16) {
    algorithm = 'aes-128-ecb';
  } else if (len === 24) {
    algorithm = 'aes-192-ecb';
  } else if (len === 32) {
    algorithm = 'aes-256-ecb';
  } else {
    throw new Error('Invalid finalKey length. Must be 32, 48, or 64 hex characters.');
  }
  return { algorithm, key };
}

/**
 * Encrypt request payload using AES-ECB
 */
export function encrypt(data: string, finalKeyHex: string): string {
  const { algorithm, key } = getCipher(finalKeyHex);
  const cipher = crypto.createCipheriv(algorithm, key, Buffer.alloc(0));
  let encrypted = cipher.update(data, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return encrypted;
}

/**
 * Decrypt response payload using AES-ECB
 */
export function decrypt(encryptedBase64: string, finalKeyHex: string): string {
  const { algorithm, key } = getCipher(finalKeyHex);
  const decipher = crypto.createDecipheriv(algorithm, key, Buffer.alloc(0));
  let decrypted = decipher.update(encryptedBase64, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

/**
 * Generate HMAC SHA256 Request Signature
 */
export function generateSignature(timestamp: string, jsonPayload: string, hmacHex: string): string {
  const key = Buffer.from(hmacHex, 'hex');
  const data = `${timestamp}-${jsonPayload}`;
  return crypto.createHmac('sha256', key).update(data).digest('base64');
}

/**
 * Normalizes phone numbers specifically for Indonesian code (+62)
 */
export function cleanPhoneNumber(number: string): string {
  if (!number) throw new Error('Number is not defined');
  let cleaned = number.replace(/[\s-]/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '+62' + cleaned.substring(1);
  } else if (cleaned.startsWith('62')) {
    cleaned = '+' + cleaned;
  }
  return cleaned;
}

/**
 * Calls Getcontact API
 */
export async function callGetContact(
  endpointUrl: string,
  phoneNumber: string,
  source: string,
  token: string,
  finalKey: string
): Promise<any> {
  const cleanedNumber = cleanPhoneNumber(phoneNumber);
  
  const payload = {
    countryCode: "us",
    phoneNumber: cleanedNumber,
    source: source,
    token: token
  };

  const jsonPayload = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const signature = generateSignature(timestamp, jsonPayload, HMAC_KEY);
  const encryptedPayload = encrypt(jsonPayload, finalKey);

  const requestBody = JSON.stringify({ data: encryptedPayload });

  const headers = {
    "X-Os": "android 9",
    "X-Mobile-Service": "GMS",
    "X-App-Version": "5.6.2",
    "X-Client-Device-Id": "63c063f778cc6ee4",
    "X-Lang": "en_US",
    "X-Token": token,
    "X-Req-Timestamp": timestamp,
    "X-Encrypted": "1",
    "X-Network-Country": "us",
    "X-Country-Code": "us",
    "X-Req-Signature": signature,
    "Content-Type": "application/json",
    "User-Agent": "okhttp/3.14.9"
  };

  const response = await fetch(endpointUrl, {
    method: 'POST',
    headers: headers,
    body: requestBody
  });

  if (!response.ok) {
    throw new Error(`Getcontact API returned HTTP ${response.status}`);
  }

  const resultJson = await response.json();
  if (!resultJson || !resultJson.data) {
    throw new Error('Invalid response payload from Getcontact API');
  }

  const decryptedPayload = decrypt(resultJson.data, finalKey);
  return JSON.parse(decryptedPayload);
}
