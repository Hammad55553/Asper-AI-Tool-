# AI Math & Computer Helper (local)

This is a minimal full-stack web app that lets you ask math and computer questions to an AI (OpenAI). It uses a small Express server to proxy requests server-side (so your API key stays secret) and a static frontend that renders math using MathJax.

Features
- Ask math questions — answers can contain LaTeX which MathJax will render.
- Ask computer-related questions and request code examples.
- Light/dark theme toggle and responsive UI.

Quick start (macOS / zsh)

1. Install Node.js (v18+ recommended).
2. In the project folder, install deps:

```bash
cd '/Users/mac/React-native/Project School'
npm install
```

3. Create an environment variable with your OpenAI API key (zsh):

```bash
export OPENAI_API_KEY="sk-..."
# or: echo "OPENAI_API_KEY=sk-..." > .env
```

4. Start the server:

```bash
npm start
```

5. Open http://localhost:3000 in your browser.

Notes
- The server uses the `openai` npm package and a model string `gpt-4o-mini`. You can change the model in `server.js` if you have different access.
- Keep your OpenAI API key secret. Do not commit `.env` with your key.
- If you want to deploy, keep the API key on the server-side only.

Troubleshooting
- If you see a warning that OPENAI_API_KEY is not set, ensure you exported it in your shell or created a `.env` file.
- If the AI fails or the model is not available, adjust the `model` field in `server.js` to a model you have access to (e.g., `gpt-4o`, `gpt-4o-mini`, or `gpt-4`).

License: MIT

## Vertex AI (Gemini) — optional setup

This project includes an optional endpoint that calls Google Vertex AI (Gemini/PaLM) at `/api/ask-vertex`.

Prerequisites
- A Google Cloud project with Vertex AI (aiplatform.googleapis.com) enabled and billing set up.
- A service account with the `Vertex AI User` role and a JSON key file (preferred for server-to-server auth).

Quick setup
1. Create a service account in Google Cloud Console and grant `Vertex AI User`.
2. Create & download a JSON key for the service account.
3. On your local machine set these environment variables (zsh):

```bash
export GOOGLE_APPLICATION_CREDENTIALS="/full/path/to/sa-key.json"
export GOOGLE_PROJECT_ID="your-gcp-project-id"
# optional: region and model id
export GOOGLE_LOCATION="us-central1"
export GOOGLE_MODEL="text-bison@001"
```

4. Install dependencies (the repo already includes core deps; add Google auth):

```bash
cd '/Users/mac/React-native/Project School'
npm install google-auth-library
```

5. Start the server and call the Vertex endpoint:

```bash
npm start
curl -s -X POST http://localhost:3000/api/ask-vertex \
	-H "Content-Type: application/json" \
	-d '{"question":"Explain TCP three-way handshake","category":"Computer"}'
```

If you get permission or quota errors, check the Cloud Console (IAM, Quotas, Billing) and ensure the service account has the right roles and project access.

Security notes
- Keep the JSON key file private and do not commit it to source control. Use environment variables or secret managers in production.
- Prefer service accounts for server-side access rather than API keys when possible.

# Asper-AI-Tool-
