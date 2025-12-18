require('dotenv').config();
const path = require('path');
const express = require('express');
const OpenAI = require('openai');
const { GoogleAuth } = require('google-auth-library');
const session = require('express-session');
const { OAuth2Client } = require('google-auth-library');

const PORT = process.env.PORT || 3000;
const app = express();

// Middleware to check login
const requireLogin = (req, res, next) => {
  if (req.session.loggedIn) {
    next();
  } else {
    // If it's an API call, return 401
    if (req.path.startsWith('/api') || req.path === '/auth/status') {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    // Otherwise redirect to login
    res.redirect('/login.html');
  }
};

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { index: false })); // Disable auto-index to intercept /


// simple session store for OAuth flow (suitable for local dev only)
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-session',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
}));

// Serve Login Page Publicly
app.get('/login.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});
app.get('/login.js', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.js')));
app.get('/styles.css', (req, res) => res.sendFile(path.join(__dirname, 'public', 'styles.css'))); // Allow styles

// Login Endpoint
app.post('/auth/login', (req, res) => {
  const { username, password } = req.body;
  // Simple hardcoded auth
  if (username === 'admin' && password === 'password123') {
    req.session.loggedIn = true;
    return res.json({ success: true });
  }
  res.status(401).json({ error: 'Invalid credentials' });
});

// Logout Endpoint
app.post('/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Protect Root
app.get('/', requireLogin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Protect all other static files by default (except the ones above)
app.use(requireLogin, express.static(path.join(__dirname, 'public')));

const openaiApiKey = process.env.OPENAI_API_KEY;
let client = null;
let DEMO_MODE = false;

// Check for OpenAI OR Google credentials
if (openaiApiKey) {
  client = new OpenAI({ apiKey: openaiApiKey });
} else if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GOOGLE_PROJECT_ID) {
  console.log('Using Google Vertex AI configuration.');
} else {
  console.warn('No API keys set. Starting server in DEMO mode.');
  DEMO_MODE = true;
}

app.post('/api/ask', async (req, res) => {
  try {
    const { question, category } = req.body;
    console.log(`[API] Received request. Category: ${category}, Question: "${question}"`);

    if (!question || question.trim() === '') {
      return res.status(400).json({ error: 'Missing question' });
    }

    // Defaulting to Pollinations.ai (Free, No Key)
    console.log('[API] Using Pollinations API (Free)...');
    try {
      // Pollinations accepts GET/POST. We'll use simple GET or POST.
      // Format: https://text.pollinations.ai/PROMPT

      const fullPrompt = `You are a helpful math and computer assistant. ${question}`;
      const encoded = encodeURIComponent(fullPrompt);
      const url = `https://text.pollinations.ai/${encoded}`;

      console.log('[API] Pollinations URL constructed');

      const resp = await fetch(url);
      if (!resp.ok) {
        throw new Error(`Pollinations API error ${resp.status}`);
      }

      const answer = await resp.text();
      console.log('[API] Pollinations Answer length:', answer.length);

      return res.json({ answer });
    } catch (pErr) {
      console.error('[API] Pollinations error:', pErr);
      return res.status(500).json({ error: 'Pollinations AI error', detail: pErr.message });
    }
  } catch (err) {
    console.error('API error', err);
    res.status(500).json({ error: 'Server error', detail: err?.message || String(err) });
  }
});

// Vertex AI (Google Gemini / PaLM) endpoint
app.post('/api/ask-vertex', async (req, res) => {
  try {
    const { question, category } = req.body;
    if (!question || question.trim() === '') return res.status(400).json({ error: 'Missing question' });

    // Prefer environment variable, but fall back to the user's provided project ID so
    // the endpoint works out-of-the-box if the developer asked to embed the ID.
    const project = process.env.GOOGLE_PROJECT_ID || 'shining-medium-481422-u4';
    const location = process.env.GOOGLE_LOCATION || 'us-central1';
    const modelId = process.env.GOOGLE_MODEL || 'text-bison@001';

    if (!project) return res.status(400).json({ error: 'Missing GOOGLE_PROJECT_ID in environment' });

    // Build the Vertex AI GenerateText endpoint URL
    const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/${modelId}:generateText`;

    // If the user authenticated via OAuth, prefer using their access token stored in session.
    let accessToken = null;
    if (req.session && req.session.google_oauth && req.session.google_oauth.tokens && req.session.google_oauth.tokens.access_token) {
      accessToken = req.session.google_oauth.tokens.access_token;
    } else {
      const auth = new GoogleAuth({ scopes: 'https://www.googleapis.com/auth/cloud-platform' });
      const client = await auth.getClient();
      const tokenResponse = await client.getAccessToken();
      accessToken = tokenResponse?.token || tokenResponse;
    }

    const body = {
      instances: [{ content: question }],
      parameters: { maxOutputTokens: 512, temperature: 0.2 }
    };

    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await resp.json();

    // Attempt to extract text from common response shapes
    const answer = data?.candidates?.[0]?.content || data?.predictions?.[0]?.content || JSON.stringify(data);
    res.json({ answer });
  } catch (err) {
    console.error('Vertex API error', err);
    res.status(500).json({ error: 'Vertex API error', detail: err?.message || String(err) });
  }
});

// Hugging Face Inference endpoint (optional, uses HF_API_KEY)
app.post('/api/ask-hf', async (req, res) => {
  try {
    const { question, category } = req.body;
    if (!question || question.trim() === '') return res.status(400).json({ error: 'Missing question' });

    const hfApiKey = process.env.HF_API_KEY;
    const hfModel = process.env.HF_MODEL || 'gpt2';
    if (!hfApiKey) return res.status(400).json({ error: 'Missing HF_API_KEY in environment' });

    const url = `https://api-inference.huggingface.co/models/${hfModel}`;
    const body = {
      inputs: question,
      parameters: { max_new_tokens: 256, temperature: 0.6 }
    };

    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${hfApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await resp.json();
    if (!resp.ok) {
      return res.status(500).json({ error: 'Hugging Face error', detail: data });
    }

    // Try to extract text from common HF response shapes
    let answer = '';
    if (Array.isArray(data) && data[0] && data[0].generated_text) answer = data[0].generated_text;
    else if (data && data.generated_text) answer = data.generated_text;
    else answer = JSON.stringify(data);

    res.json({ answer });
  } catch (err) {
    console.error('Hugging Face API error', err);
    res.status(500).json({ error: 'Hugging Face API error', detail: err?.message || String(err) });
  }
});
// OAuth endpoints (browser-based) - optional: uses GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET
app.get('/auth/google', (req, res) => {
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT || `http://localhost:${process.env.PORT || 3000}/auth/google/callback`;
  const client = new OAuth2Client(process.env.GOOGLE_OAUTH_CLIENT_ID, process.env.GOOGLE_OAUTH_CLIENT_SECRET, redirectUri);
  const authUrl = client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/cloud-platform',
      'openid',
      'profile',
      'email'
    ]
  });
  res.redirect(authUrl);
});

app.get('/auth/google/callback', async (req, res) => {
  try {
    const code = req.query.code;
    const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT || `http://localhost:${process.env.PORT || 3000}/auth/google/callback`;
    const client = new OAuth2Client(process.env.GOOGLE_OAUTH_CLIENT_ID, process.env.GOOGLE_OAUTH_CLIENT_SECRET, redirectUri);
    const r = await client.getToken(code);
    // store tokens in session (local dev only)
    req.session.google_oauth = {
      tokens: r.tokens,
      obtainedAt: Date.now()
    };
    res.send('<html><body><h2>Google OAuth successful</h2><p>You can now return to the app. Close this tab.</p></body></html>');
  } catch (err) {
    console.error('OAuth callback error', err);
    res.status(500).send('OAuth error');
  }
});

// helper to inspect oauth session (no secrets printed)
app.get('/auth/status', (req, res) => {
  const status = !!(req.session && req.session.google_oauth && req.session.google_oauth.tokens);
  res.json({ authenticated: status });
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
