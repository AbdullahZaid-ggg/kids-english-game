/**
 * Swappable AI Provider Layer (Gemini & NVIDIA / OpenAI-compatible)
 * Strictly server-side: API keys are never exposed to the client or logged.
 */

const SYSTEM_SAFETY_PROMPT = `أنت "كيمو"، مساعد ذكي ودود وآمن مخصص لتعليم الأطفال في المرحلة الابتدائية (أعمار 6 إلى 12 سنة، خصوصاً صف رابع وخامس ابتدائي) اللغة الإنجليزية باللغة العربية.
القواعد الصارمة:
1. استخدم لغة عربية بسيطة ومشجعة ومناسبة للأطفال، وإنجليزية واضحة ومناسبة للمبتدئين.
2. يُمنع منعاً باتاً أي محتوى غير لائق أو مخيف أو عنيف أو معقد.
3. التزم دائماً بصيغة JSON المطلوبة بدقة دون أي نص إضافي خارج JSON عند طلب بيانات مهيكلة.`;

function normalizeProvider(raw) {
  const val = String(raw || 'gemini').trim().toLowerCase();
  if (val === 'nvidia' || val === 'openai' || val === 'openai-compatible') {
    return 'nvidia';
  }
  return 'gemini';
}

export function getAIConfigStatus() {
  const provider = normalizeProvider(process.env.AI_PROVIDER);
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const nvidiaKey = (process.env.NVIDIA_API_KEY || '').trim();

  const hasGemini = geminiKey.length > 0;
  const hasNvidia = nvidiaKey.length > 0;
  const activeKeyPresent = provider === 'gemini' ? hasGemini : hasNvidia;

  return {
    aiEnabled: activeKeyPresent,
    provider,
    availableProviders: {
      gemini: hasGemini,
      nvidia: hasNvidia,
    },
    message: activeKeyPresent
      ? `المساعد الذكي مفعل (${provider === 'gemini' ? 'Gemini' : 'NVIDIA / OpenAI-compatible'})`
      : 'المساعد الذكي غير مفعل حالياً لعدم إضافة مفتاح API في ملف .env. جميع الدروس والألعاب المحلية تعمل بشكل كامل!',
  };
}

function extractJsonFromText(text) {
  const cleaned = String(text || '').trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;
  try {
    return JSON.parse(candidate);
  } catch {
    const startObj = candidate.indexOf('{');
    const endObj = candidate.lastIndexOf('}');
    if (startObj !== -1 && endObj > startObj) {
      return JSON.parse(candidate.slice(startObj, endObj + 1));
    }
    throw new Error('لم يتمكن المساعد الذكي من تنسيق الرد بشكل صحيح.');
  }
}

async function callGemini(prompt, { expectJson = true } = {}) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('AI_DISABLED');
  }
  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const body = {
    systemInstruction: {
      parts: [{ text: SYSTEM_SAFETY_PROMPT }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature: 0.6,
      maxOutputTokens: 1200,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`تعذر الاتصال بخدمة Gemini (رمز الحالة ${res.status})`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!text) {
    throw new Error('لم يرد نموذج Gemini بمحتوى.');
  }
  return expectJson ? extractJsonFromText(text) : text.trim();
}

async function callNvidiaOpenAI(prompt, { expectJson = true } = {}) {
  const apiKey = (process.env.NVIDIA_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('AI_DISABLED');
  }
  const baseUrl = (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');
  const model = (process.env.NVIDIA_MODEL || 'meta/llama-3.1-8b-instruct').trim();

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.6,
      max_tokens: 1200,
      messages: [
        { role: 'system', content: SYSTEM_SAFETY_PROMPT },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`تعذر الاتصال بخدمة NVIDIA / OpenAI-compatible (رمز الحالة ${res.status})`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text) {
    throw new Error('لم يرد النموذج بمحتوى.');
  }
  return expectJson ? extractJsonFromText(text) : text.trim();
}

async function runPrompt(prompt, options = { expectJson: true }) {
  const status = getAIConfigStatus();
  if (!status.aiEnabled) {
    const err = new Error(status.message);
    err.code = 'AI_DISABLED';
    throw err;
  }
  if (status.provider === 'nvidia') {
    return callNvidiaOpenAI(prompt, options);
  }
  return callGemini(prompt, options);
}

export async function generateKidContent({ level = 1, topic = 'الحيوانات', existingWords = [] }) {
  const safeLevel = Math.min(3, Math.max(1, Number(level) || 1));
  const avoidList = existingWords.slice(0, 20).join(', ');
  const prompt = `أنشئ محتوى تعليمي جديد باللغة الإنجليزية لطفل في المرحلة الابتدائية.
المستوى: ${safeLevel} (1 = مبتدئ جداً، 2 = متوسط، 3 = متقدم للمرحلة الابتدائية)
الموضوع: ${topic}
تجنب تكرار هذه الكلمات إن أمكن: ${avoidList || 'لا يوجد'}

أعد JSON فقط بهذه البنية الدقيقة:
{
  "titleAr": "عنوان قصير مشجع",
  "words": [
    {
      "word": "EnglishWord",
      "arabic": "المعنى بالعربية",
      "phonetic": "نطق مبسط بحروف عربية أو إنجليزية",
      "emoji": "🌟",
      "exampleEn": "Simple short English sentence.",
      "exampleAr": "ترجمة الجملة بالعربية"
    }
  ],
  "sentences": [
    {
      "en": "Simple sentence for kids.",
      "ar": "الترجمة العربية"
    }
  ],
  "quiz": [
    {
      "questionAr": "سؤال واضح بالعربية",
      "promptEn": "English word or clue",
      "options": ["خيار 1", "خيار 2", "خيار 3", "خيار 4"],
      "correctIndex": 0,
      "hintAr": "تلميح لطيف للطفل"
    }
  ]
}
اجعل عدد الكلمات 4، والجمل 2، وأسئلة الاختبار 3.`;

  return runPrompt(prompt, { expectJson: true });
}

export async function explainMistakeForKid({ item, userAnswer, correctAnswer, level = 1 }) {
  const prompt = `طفل في المرحلة الابتدائية (المستوى ${level}) أخطأ في سؤال إنجليزي:
- الكلمة أو الجملة: "${item}"
- إجابة الطفل: "${userAnswer}"
- الإجابة الصحيحة: "${correctAnswer}"

اشرح له الخطأ بلطف وبساطة باللغة العربية في 2-3 جمل قصيرة، وأعطه حيلة صغيرة أو مثالاً سهلاً ليتذكر الإجابة الصحيحة.
أعد JSON فقط:
{
  "encouragement": "عبارة تشجيعية لطيفة",
  "explanationAr": "الشرح المبسط بالعربية",
  "tipEn": "Simple English example or memory tip",
  "tipAr": "ترجمة المثال أو الحيلة"
}`;

  return runPrompt(prompt, { expectJson: true });
}

export async function suggestNextStepForKid({ level = 1, completedTopics = [], wrongWords = [], todayStats = {} }) {
  const prompt = `اقترح الخطوة التعليمية التالية لطفل في المرحلة الابتدائية بناءً على تقدمه:
- المستوى الحالي: ${level}
- المواضيع المكتملة: ${completedTopics.join('، ') || 'لم يكمل موضوعاً بعد'}
- الكلمات التي أخطأ فيها ويحتاج مراجعتها: ${wrongWords.slice(0, 10).join(', ') || 'لا يوجد'}
- إحصائيات اليوم: ${todayStats.correctCount || 0} إجابة صحيحة، ${todayStats.wrongCount || 0} أخطاء، ${Math.round((todayStats.secondsSpent || 0) / 60)} دقيقة.

أعد JSON فقط:
{
  "greeting": "تحية مشجعة باسم كيمو",
  "recommendationTitle": "عنوان الاقتراح",
  "reasonAr": "لماذا نقترح هذا الآن (جملة أو جملتان)",
  "suggestedAction": "review | flashcards | sentences | quiz",
  "encouragement": "رسالة تحفيزية قصيرة"
}`;

  return runPrompt(prompt, { expectJson: true });
}
