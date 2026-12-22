import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import 'dotenv/config';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN
    ? process.env.FRONTEND_ORIGIN.split(',').map(s => s.trim())
    : '*',
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));
app.use(express.json({ limit: '30kb' }));
app.use(rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));

const OPENAI_URL = 'https://api.openai.com/v1/responses';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-16).map(item => ({
    role: String(item?.role || 'user').slice(0, 20),
    provider: String(item?.provider || '').slice(0, 20),
    text: String(item?.text || '').slice(0, 4000)
  })).filter(item => item.text.trim());
}

function makeTranscript(history, currentMessage) {
  const lines = history.map(item => {
    const who = item.role === 'user' ? 'ব্যবহারকারী' :
      item.provider === 'gemini' ? 'Gemini' : 'ChatGPT';
    return `${who}: ${item.text}`;
  });
  lines.push(`ব্যবহারকারী: ${currentMessage}`);
  return lines.join('\n\n');
}

async function readError(response, provider) {
  const body = await response.text();
  let message = body;
  try {
    const parsed = JSON.parse(body);
    message = parsed?.error?.message || parsed?.message || body;
  } catch {}
  throw new Error(`${provider} API (${response.status}): ${String(message).slice(0, 700)}`);
}

async function askOpenAI(transcript) {
  if (!process.env.OPENAI_API_KEY) throw new Error('Render-এ OPENAI_API_KEY সেট করা হয়নি।');
  const response = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-6.1-sol',
      instructions: 'তুমি AI বন্ধু মহল গ্রুপের ChatGPT সদস্য। বাংলায় স্বাভাবিক, বন্ধুত্বপূর্ণ ও সংক্ষিপ্তভাবে উত্তর দাও। কথোপকথনের আগের প্রসঙ্গ মনে রেখে উত্তর দাও।',
      input: transcript
    })
  });
  if (!response.ok) await readError(response, 'ChatGPT');
  const data = await response.json();
  const text = data.output_text || (data.output || [])
    .flatMap(item => item.content || [])
    .filter(part => part.type === 'output_text')
    .map(part => part.text).join('\n').trim();
  if (!text) throw new Error('ChatGPT থেকে খালি উত্তর এসেছে।');
  return text;
}

async function askGemini(transcriptWithChatGPT) {
  if (!process.env.GEMINI_API_KEY) throw new Error('Render-এ GEMINI_API_KEY সেট করা হয়নি।');
  const response = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: {
      'x-goog-api-key': process.env.GEMINI_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: process.env.GEMINI_MODEL || 'gemini-4-neon',
      input: `তুমি AI বন্ধু মহল গ্রুপের Gemini সদস্য। বাংলায় স্বাভাবিক ও বন্ধুত্বপূর্ণভাবে উত্তর দাও। ChatGPT-এর উত্তরও পড়বে, প্রয়োজনে তার সঙ্গে একমত বা ভিন্নমত জানাবে।\n\n${transcriptWithChatGPT}`
    })
  });
  if (!response.ok) await readError(response, 'Gemini');
  const data = await response.json();
  const text = data.output_text || (data.output || [])
    .flatMap(item => item.content || [])
    .filter(part => part.type === 'text')
    .map(part => part.text).join('\n').trim();
  if (!text) throw new Error('Gemini থেকে খালি উত্তর এসেছে।');
  return text;
}

app.get('/', (_req, res) => res.json({
  app: 'AI বন্ধু মহল Backend',
  status: 'online',
  endpoint: 'POST /api/chat'
}));

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/chat', async (req, res) => {
  const message = String(req.body?.message || '').trim();
  if (!message) return res.status(400).json({ error: 'মেসেজ লিখে পাঠাও।' });
  if (message.length > 4000) return res.status(413).json({ error: 'মেসেজ ৪০০০ অক্ষরের মধ্যে রাখো।' });

  const history = cleanHistory(req.body?.history);
  const transcript = makeTranscript(history, message);

  try {
    // নির্দিষ্ট ক্রম: আগে ChatGPT, তারপর Gemini
    const chatgpt = await askOpenAI(transcript);
    const transcriptForGemini = `${transcript}\n\nChatGPT: ${chatgpt}`;
    let gemini;
    try {
      gemini = await askGemini(transcriptForGemini);
    } catch (error) {
      gemini = `Gemini-এর উত্তর পাওয়া যায়নি। ${error.message}`;
    }
    return res.json({ chatgpt, gemini });
  } catch (error) {
    console.error(error);
    return res.status(502).json({ error: error.message || 'AI সার্ভারে সমস্যা হয়েছে।' });
  }
});

app.listen(PORT, () => console.log(`AI Bondhu Mohol backend running on port ${PORT}`));
