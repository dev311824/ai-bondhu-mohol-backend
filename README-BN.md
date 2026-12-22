# AI বন্ধু মহল — Backend

এই সার্ভার মেসেজ পেলে প্রথমে OpenAI ChatGPT-কে, তারপর Gemini-কে জিজ্ঞেস করে। Gemini ChatGPT-এর উত্তরটিও প্রসঙ্গ হিসেবে পায়।

## GitHub-এ আপলোড
1. GitHub-এ নতুন repository তৈরি করো: `ai-bondhu-mohol-backend`
2. এই ফোল্ডারের ফাইলগুলো repository-তে আপলোড করো। `.env` বা API Key কখনো আপলোড করবে না।

## Render-এ চালু করা
1. Render-এ New + → Web Service বেছে নাও এবং GitHub repository সংযোগ করো।
2. Runtime: Node; Build Command: `npm install`; Start Command: `npm start`.
3. Environment Variables-এ যোগ করো:
   - `OPENAI_API_KEY` = তোমার OpenAI secret key
   - `GEMINI_API_KEY` = তোমার Gemini key
   - `OPENAI_MODEL` = তোমার API account-এ উপলভ্য model ID (ডিফল্ট `gpt-6.1-sol`)
   - `GEMINI_MODEL` = তোমার API account-এ উপলভ্য model ID (ডিফল্ট `gemini-4-neon`)
4. Deploy শেষ হলে Render URL কপি করো।
5. ব্রাউজারে `https://তোমার-render-url/health` খুলে `{"status":"ok"}` দেখলে সার্ভার চালু।

## Hopweb HTML-এ
`API_URL`-কে `https://your-render-url/api/chat`-এর মতো তোমার Render URL দিয়ে বদলাবে (URL-টি ইংরেজি অক্ষরে হুবহু বসাবে)।

Backend `POST /api/chat`-এ `{ "message": "...", "history": [] }` নেয় এবং `{ "chatgpt": "...", "gemini": "..." }` ফেরত দেয়।

## নিরাপত্তা
- API Key শুধু Render Environment Variables-এ রাখবে।
- `.env` GitHub-এ আপলোড করবে না।
- API ব্যবহারে খরচ হতে পারে; OpenAI ও Google AI Studio-তে usage/billing limit দেখে নেবে।
