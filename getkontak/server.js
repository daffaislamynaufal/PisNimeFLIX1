const express = require('express');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const CONFIG_FILE = path.join(__dirname, 'config.json');

// Enable JSON parser for POST body
app.use(express.json());

// Apply Secure Headers (CSP, Frame-Options, Content-Type sniffing prevention)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none';");
  next();
});

// Serve frontend static assets from public folder
app.use(express.static(path.join(__dirname, 'public')));

// Unofficial Getcontact HMAC Key constant
const HMAC_KEY = '793167597c4a25263656206b5469243e5f416c69385d2f7843716d4d4d5031242a29493846774a2c2a725f59554d2034683f40372b40233c3e2b772d65335657';

// Session storage (Token -> Expiration timestamp)
const sessions = new Map();

/**
 * Parses raw Cookie header string into a key-value object
 */
function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    const name = parts.shift().trim();
    if (name) {
      list[name] = decodeURIComponent(parts.join('='));
    }
  });
  return list;
}

/**
 * Authentication middleware for Admin endpoints
 */
function requireAdmin(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const sessionToken = cookies['admin_session'];
  
  if (sessionToken && sessions.has(sessionToken)) {
    const expiry = sessions.get(sessionToken);
    if (Date.now() < expiry) {
      // Extend session lifetime on activity (30 minutes)
      sessions.set(sessionToken, Date.now() + 30 * 60 * 1000);
      return next();
    } else {
      sessions.delete(sessionToken);
    }
  }
  
  return res.status(401).json({ success: false, error: 'Unauthorized. Please login first.' });
}

/**
 * Reads settings from config.json
 */
function readConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error reading config.json:', e.message);
  }
  return { token: '', finalKey: '', adminUsername: 'admin', adminPassword: 'admin123' };
}

/**
 * Writes settings to config.json
 */
function writeConfig(config) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (e) {
    console.error('Error writing config.json:', e.message);
    return false;
  }
}

/**
 * Get cipher algorithm and key buffer based on finalKey length
 */
function getCipher(finalKeyHex) {
  const key = Buffer.from(finalKeyHex, 'hex');
  const len = key.length;
  let algorithm;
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
function encrypt(data, finalKeyHex) {
  const { algorithm, key } = getCipher(finalKeyHex);
  const cipher = crypto.createCipheriv(algorithm, key, Buffer.alloc(0));
  let encrypted = cipher.update(data, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return encrypted;
}

/**
 * Decrypt response payload using AES-ECB
 */
function decrypt(encryptedBase64, finalKeyHex) {
  const { algorithm, key } = getCipher(finalKeyHex);
  const decipher = crypto.createDecipheriv(algorithm, key, Buffer.alloc(0));
  let decrypted = decipher.update(encryptedBase64, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

/**
 * Generate HMAC SHA256 Request Signature
 */
function generateSignature(timestamp, jsonPayload, hmacHex) {
  const key = Buffer.from(hmacHex, 'hex');
  const data = `${timestamp}-${jsonPayload}`;
  return crypto.createHmac('sha256', key).update(data).digest('base64');
}

/**
 * Normalizes phone numbers specifically for Indonesian code (+62)
 */
function cleanPhoneNumber(number) {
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
async function callGetContact(endpointUrl, phoneNumber, source, token, finalKey) {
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
    const errorText = await response.text();
    throw new Error(`Getcontact API returned HTTP ${response.status}`);
  }

  const resultJson = await response.json();
  if (!resultJson || !resultJson.data) {
    throw new Error('Invalid response payload from Getcontact API');
  }

  const decryptedPayload = decrypt(resultJson.data, finalKey);
  return JSON.parse(decryptedPayload);
}

/**
 * Admin Session Login API
 */
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const config = readConfig();
  
  const correctUsername = config.adminUsername || 'admin';
  const correctPassword = config.adminPassword || 'admin123';

  if (username === correctUsername && password === correctPassword) {
    const sessionToken = crypto.randomBytes(32).toString('hex');
    
    // Cache session with 30 minutes expiry
    sessions.set(sessionToken, Date.now() + 30 * 60 * 1000);
    
    // Set HttpOnly session cookie
    res.setHeader('Set-Cookie', `admin_session=${sessionToken}; HttpOnly; Path=/; SameSite=Lax; Max-Age=1800`);
    return res.json({ success: true, message: 'Logged in successfully.' });
  }

  return res.status(401).json({ success: false, error: 'Invalid username or password.' });
});

/**
 * Admin Session Logout API
 */
app.post('/api/logout', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const sessionToken = cookies['admin_session'];
  
  if (sessionToken) {
    sessions.delete(sessionToken);
  }
  
  // Clear cookie
  res.setHeader('Set-Cookie', 'admin_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  return res.json({ success: true, message: 'Logged out successfully.' });
});

/**
 * Config endpoints for the local JSON database config (Protected by requireAdmin)
 */
app.get('/api/config', requireAdmin, (req, res) => {
  const config = readConfig();
  res.json({
    success: true,
    token: config.token,
    finalKey: config.finalKey
  });
});

app.post('/api/config', requireAdmin, (req, res) => {
  const { token, finalKey } = req.body;
  if (!token || !finalKey) {
    return res.status(400).json({ success: false, error: 'Token and Final Key are required.' });
  }

  const currentConfig = readConfig();
  const success = writeConfig({
    ...currentConfig,
    token: token.trim(),
    finalKey: finalKey.trim()
  });

  if (success) {
    return res.json({ success: true, message: 'Configuration saved successfully.' });
  } else {
    return res.status(500).json({ success: false, error: 'Failed to write configuration to file.' });
  }
});

/**
 * BFF Endpoint: Search Contact details and tags using config.json credentials
 */
app.post('/api/search', async (req, res) => {
  const { phoneNumber } = req.body;
  
  // Read credentials from server database
  const config = readConfig();
  const token = config.token;
  const finalKey = config.finalKey;

  if (!phoneNumber) {
    return res.status(400).json({ success: false, error: 'Phone number is required.' });
  }
  if (!token || !finalKey) {
    return res.status(400).json({ success: false, error: 'Getcontact credentials are not configured. Please open the Admin Page to set them up.' });
  }

  try {
    const detailUrl = 'https://pbssrv-centralevents.com/v2.8/number-detail';
    const searchUrl = 'https://pbssrv-centralevents.com/v2.8/search';

    // Execute parallel lookups for tags and profile
    const [detailResult, searchResult] = await Promise.allSettled([
      callGetContact(detailUrl, phoneNumber, 'profile', token, finalKey),
      callGetContact(searchUrl, phoneNumber, 'search', token, finalKey)
    ]);

    const data = {
      success: true,
      phoneNumber: cleanPhoneNumber(phoneNumber)
    };

    if (detailResult.status === 'fulfilled') {
      const detail = detailResult.value;
      const tags = detail.result && detail.result.tags 
        ? detail.result.tags.map(t => t.tag)
        : [];
      data.tags = tags;
    } else {
      console.error('Tags fetch error:', detailResult.reason.message);
      data.tagsError = detailResult.reason.message;
    }

    if (searchResult.status === 'fulfilled') {
      const search = searchResult.value;
      data.profile = search.result && search.result.profile ? search.result.profile : null;
    } else {
      console.error('Profile fetch error:', searchResult.reason.message);
      data.profileError = searchResult.reason.message;
    }

    // Handle failure case if both endpoints failed
    if (detailResult.status === 'rejected' && searchResult.status === 'rejected') {
      return res.status(500).json({
        success: false,
        error: 'Failed to retrieve info. Check your token/key credentials or CAPTCHA status.',
      });
    }

    return res.json(data);
  } catch (error) {
    console.error('Search endpoint server error');
    return res.status(500).json({ success: false, error: 'Server error processing lookup request.' });
  }
});

// Serve frontend fallback for SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Bind server strictly to 127.0.0.1 for local security
app.listen(PORT, '127.0.0.1', () => {
  console.log(`Server is running at http://127.0.0.1:${PORT}`);
});
