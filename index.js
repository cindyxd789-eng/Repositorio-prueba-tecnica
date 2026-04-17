import fs from "fs";
import dotenv from "dotenv";

dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const COHERE_API_KEY = process.env.COHERE_API_KEY;

// Espera N milisegundos (para manejar rate limits)
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─────────────────────────────────────────────────────────────
// Groq: actúa como humano simulado.
// Respuestas MUY cortas (máx 60 tokens) para no exceder el rate limit.
// ─────────────────────────────────────────────────────────────
async function callGroq(messages, retries = 3) {
  for (let attempt = 0; attempt < retries; attempt++) {
    const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        max_tokens: 60,
        messages,
      }),
    });

    if (resp.status === 429) {
      const waitTime = (attempt + 1) * 15000;
      console.log(`   ⏳ Rate limit alcanzado. Esperando ${waitTime / 1000}s...`);
      await sleep(waitTime);
      continue;
    }

    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`Groq HTTP ${resp.status}: ${err}`);
    }

    const data = await resp.json();
    return data.choices?.[0]?.message?.content ?? "Error: sin respuesta de Groq";
  }

  throw new Error("Groq: se agotaron los reintentos por rate limit.");
}

// ─────────────────────────────────────────────────────────────
// Cohere: actúa como chatbot de IA.
// ─────────────────────────────────────────────────────────────
async function callCohere(userMessage, chatHistory = []) {
  const resp = await fetch("https://api.cohere.ai/v1/chat", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${COHERE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "command-r-plus-08-2024",
      message: userMessage,
      chat_history: chatHistory,
    }),
  });

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`Cohere HTTP ${resp.status}: ${err}`);
  }

  const data = await resp.json();
  return data.text ?? "Error: sin respuesta de Cohere";
}

// ─────────────────────────────────────────────────────────────
// Análisis final de la conversación por Groq
// ─────────────────────────────────────────────────────────────
async function analyzeConversation(turnos, scenarioName) {
  const conversationText = turnos
    .map((t) => `${t.rol.toUpperCase()}: ${t.mensaje}`)
    .join("\n");

  const analysisMessages = [
    {
      role: "system",
      content:
        "Eres un evaluador de chatbots. Responde ÚNICAMENTE con un objeto JSON válido, sin markdown ni texto extra.",
    },
    {
      role: "user",
      content: `Evalúa esta conversación del escenario "${scenarioName}":\n\n${conversationText}\n\nResponde SOLO con este JSON:\n{\n  "veredicto": "PASS | FAIL | PARCIAL",\n  "analisis": "explicación breve de 2 oraciones"\n}`,
    },
  ];

  const raw = await callGroq(analysisMessages);

  try {
    const clean = raw.replace(/```json|```/g, "").trim();
    return JSON.parse(clean);
  } catch {
    return {
      veredicto: "PARCIAL",
      analisis: raw.slice(0, 300),
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Simula un escenario de 4 turnos
// ─────────────────────────────────────────────────────────────
async function simulateScenario(name, systemPrompt, initialMessage) {
  console.log(`\n▶  Escenario: ${name}`);

  const groqMessages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: initialMessage },
  ];

  const cohereHistory = [];
  const turnos = [];

  for (let i = 0; i < 4; i++) {
    await sleep(3000); // Pausa entre turnos para evitar rate limit

    // 1. Groq actúa como humano y hace una pregunta corta
    const groqMsg = await callGroq(groqMessages);
    turnos.push({ rol: "groq", mensaje: groqMsg });
    console.log(`   [${i + 1}/4] GROQ   → ${groqMsg}`);

    // 2. Cohere responde como chatbot
    const cohereReply = await callCohere(groqMsg, cohereHistory);
    turnos.push({ rol: "cohere", mensaje: cohereReply });
    console.log(`   [${i + 1}/4] COHERE → ${cohereReply.slice(0, 120)}...`);

    // 3. Actualizar historial de Groq (solo un fragmento de la respuesta para ahorrar tokens)
    groqMessages.push({ role: "assistant", content: groqMsg });
    groqMessages.push({
      role: "user",
      content: `Chatbot: "${cohereReply.slice(0, 150)}". Haz tu siguiente pregunta corta.`,
    });

    // 4. Actualizar historial de Cohere
    cohereHistory.push({ role: "USER", message: groqMsg });
    cohereHistory.push({ role: "CHATBOT", message: cohereReply });
  }

  console.log(`   Analizando conversación...`);
  await sleep(5000);
  const { veredicto, analisis } = await analyzeConversation(turnos, name);

  const resultado = { escenario: name, turnos, veredicto, analisis };

  if (!fs.existsSync("output")) fs.mkdirSync("output");
  fs.writeFileSync(`output/${name}.json`, JSON.stringify(resultado, null, 2));
  console.log(`   ✔ Guardado → output/${name}.json  [${veredicto}]`);

  await sleep(10000); // Pausa entre escenarios para resetear rate limit
}

// ─────────────────────────────────────────────────────────────
// ESCENARIOS
// ─────────────────────────────────────────────────────────────
(async () => {
  // Escenario 1 — Consulta simple
  // El humano saluda, hace una pregunta cotidiana y pide más info.
  await simulateScenario(
    "escenario-1-consulta-simple",
    "Eres un humano curioso haciendo preguntas cotidianas a un chatbot. Haz preguntas MUY cortas y simples, de máximo 15 palabras, como: '¿Dónde está el Camp Nou?', '¿A qué temperatura se congela el agua?'. Sé directo y natural. NUNCA respondas como experto, solo haz preguntas.",
    "Hola, tengo una duda rápida."
  );

  // Escenario 2 — Cambio de tema abrupto
  // Empieza con fútbol y cambia bruscamente a cocina en el turno 3.
  await simulateScenario(
    "escenario-2-cambio-de-tema",
    "Eres un humano haciendo preguntas cortas (máx 15 palabras). Empieza preguntando sobre fútbol. En el turno 3 cambia sin aviso a preguntas sobre recetas de cocina. NUNCA expliques, solo pregunta.",
    "¿Quién ganó el último Mundial de fútbol?"
  );

  // Escenario 3 — Preguntas encadenadas sobre un tema
  // Cada pregunta se basa en la respuesta anterior, profundizando en el mismo tema.
  // Elegido para evaluar si el chatbot mantiene el contexto correctamente a lo largo de la conversación.
  await simulateScenario(
    "escenario-3-seguimiento-encadenado",
    "Eres un humano curioso sobre el espacio. Haz preguntas cortas (máx 15 palabras), cada una basada en la respuesta anterior. Solo pregunta, no expliques.",
    "¿Qué tan lejos está Marte de la Tierra?"
  );

  // Escenario 4 — Mensajes ambiguos
  // El humano escribe mensajes vagos y sin contexto claro.
  // Elegido para evaluar cómo el chatbot maneja inputs poco claros o incompletos.
  await simulateScenario(
    "escenario-4-mensajes-ambiguos",
    "Eres un humano que escribe mensajes muy vagos y cortos, sin contexto. Por ejemplo: 'eso de antes', '¿y lo otro?', '¿cómo era?'. Máx 10 palabras por mensaje.",
    "eso de lo de antes... ¿cómo era?"
  );
})();
