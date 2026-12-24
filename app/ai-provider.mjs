export function detectAIProvider(env = process.env) {
  const customBase = env.DEARHER_AI_BASE_URL?.trim();
  const customKey = env.DEARHER_AI_API_KEY?.trim();
  const overrideModel = env.DEARHER_AI_MODEL?.trim();

  if (customBase && customKey) {
    return {
      kind: "openai-compat",
      id: "custom",
      label: "Custom AI",
      endpoint: customBase.replace(/\/+$/, "") + (customBase.includes("/chat/completions") ? "" : "/chat/completions"),
      key: customKey,
      model: overrideModel || "gpt-4o-mini",
      jsonMode: true,
    };
  }
  if (env.OPENAI_API_KEY?.trim()) {
    return {
      kind: "openai-compat",
      id: "openai",
      label: "OpenAI",
      endpoint: "https://api.openai.com/v1/chat/completions",
      key: env.OPENAI_API_KEY.trim(),
      model: overrideModel || "gpt-4o-mini",
      jsonMode: true,
    };
  }
  if (env.GEMINI_API_KEY?.trim()) {
    return {
      kind: "gemini",
      id: "gemini",
      label: "Google Gemini",
      key: env.GEMINI_API_KEY.trim(),
      model: (overrideModel || "gemini-3.5-flash-lite").replace(/^models\//, ""),
    };
  }
  if (env.GROQ_API_KEY?.trim()) {
    return {
      kind: "openai-compat",
      id: "groq",
      label: "Groq",
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      key: env.GROQ_API_KEY.trim(),
      model: overrideModel || "llama-3.3-70b-versatile",
      jsonMode: true,
    };
  }
  if (env.ANTHROPIC_API_KEY?.trim()) {
    return {
      kind: "anthropic",
      id: "anthropic",
      label: "Anthropic Claude",
      key: env.ANTHROPIC_API_KEY.trim(),
      model: overrideModel || "claude-3-5-haiku-latest",
    };
  }
  if (env.OPENROUTER_API_KEY?.trim()) {
    return {
      kind: "openai-compat",
      id: "openrouter",
      label: "OpenRouter",
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      key: env.OPENROUTER_API_KEY.trim(),
      model: overrideModel || "meta-llama/llama-3.3-70b-instruct:free",
      jsonMode: false,
      extraHeaders: {
        "HTTP-Referer": "https://dearher.co",
        "X-Title": "Dear Her 2027 Guide",
      },
    };
  }
  if (env.DEEPSEEK_API_KEY?.trim()) {
    return {
      kind: "openai-compat",
      id: "deepseek",
      label: "DeepSeek",
      endpoint: "https://api.deepseek.com/v1/chat/completions",
      key: env.DEEPSEEK_API_KEY.trim(),
      model: overrideModel || "deepseek-chat",
      jsonMode: true,
    };
  }
  if (env.XAI_API_KEY?.trim()) {
    return {
      kind: "openai-compat",
      id: "xai",
      label: "xAI Grok",
      endpoint: "https://api.x.ai/v1/chat/completions",
      key: env.XAI_API_KEY.trim(),
      model: overrideModel || "grok-3-mini",
      jsonMode: true,
    };
  }
  return null;
}

export function parseJsonReply(rawText) {
  if (!rawText || typeof rawText !== "string") return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [];
  if (fenced?.[1]) candidates.push(fenced[1].trim());
  candidates.push(trimmed);
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed.reply === "string" && parsed.reply.trim()) {
        return {
          reply: parsed.reply.trim().slice(0, 3200),
          actions: Array.isArray(parsed.actions) ? parsed.actions : [],
        };
      }
    } catch {
      // Try next candidate
    }
  }

  // Fallback: if model returned malformed JSON containing a "reply":"..." string, rescue it cleanly
  const rescued = trimmed.match(/"reply"\s*:\s*"([\s\S]*?)"(?:\s*,\s*"actions"|\s*})/);
  if (rescued?.[1]) {
    const clean = rescued[1]
      .replace(/\\n/g, "\n")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\")
      .trim();
    if (clean) return { reply: clean.slice(0, 3200), actions: [] };
  }

  // Plain natural text response without JSON wrapping — keep it instead of throwing away a good LLM answer
  if (!trimmed.startsWith("{")) {
    return { reply: trimmed.slice(0, 3200), actions: [] };
  }
  return null;
}

export async function callLLMProvider(provider, systemPrompt, history, message) {
  if (!provider) return null;

  if (provider.kind === "openai-compat") {
    const payload = {
      model: provider.model,
      temperature: 0.7,
      max_tokens: 1100,
      messages: [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: message },
      ],
    };
    if (provider.jsonMode) {
      payload.response_format = { type: "json_object" };
    }
    const r = await fetch(provider.endpoint, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + provider.key,
        "Content-Type": "application/json",
        ...(provider.extraHeaders || {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(22000),
    });
    if (!r.ok) {
      const errBody = await r.text().catch(() => "");
      throw Error(`${provider.label} HTTP ${r.status}: ${errBody.slice(0, 180)}`);
    }
    const data = await r.json();
    return parseJsonReply(data?.choices?.[0]?.message?.content);
  }

  if (provider.kind === "gemini") {
    const contents = [
      ...history.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];
    const generationConfig = {
      temperature: 0.4,
      maxOutputTokens: 3072,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        required: ["reply", "actions"],
        properties: {
          reply: { type: "STRING" },
          actions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              required: ["label", "href"],
              properties: {
                label: { type: "STRING" },
                href: { type: "STRING" },
                mode: { type: "STRING", enum: ["interactive", "reading", "founder", "reminders"] },
              },
            },
          },
        },
      },
    };
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(provider.model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": provider.key },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig,
        }),
        signal: AbortSignal.timeout(22000),
      },
    );
    if (!r.ok) {
      const issue = r.status === 429 ? "limit" : r.status < 500 ? "configuration" : "unavailable";
      throw Object.assign(new Error("Gemini HTTP " + r.status), { issue, status: r.status });
    }
    const data = await r.json();
    const candidate = data?.candidates?.[0];
    if (data?.promptFeedback?.blockReason || (candidate?.finishReason && candidate.finishReason !== "STOP")) {
      const issue = candidate?.finishReason === "MAX_TOKENS" ? "incomplete" : "blocked";
      throw Object.assign(new Error("No complete answer"), { issue });
    }
    const text = (candidate?.content?.parts || [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text).join("");
    const result = JSON.parse(text);
    if (typeof result?.reply !== "string" || !result.reply.trim() || !Array.isArray(result.actions)) {
      throw new SyntaxError("Invalid guide response");
    }
    return { reply: result.reply.trim(), actions: result.actions };
  }

  if (provider.kind === "anthropic") {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": provider.key,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: provider.model,
        max_tokens: 1200,
        temperature: 0.7,
        system: systemPrompt,
        messages: [...history, { role: "user", content: message }],
      }),
      signal: AbortSignal.timeout(22000),
    });
    if (!r.ok) {
      const errBody = await r.text().catch(() => "");
      throw Error(`Anthropic HTTP ${r.status}: ${errBody.slice(0, 180)}`);
    }
    const data = await r.json();
    const text = data?.content?.find((c) => c.type === "text")?.text;
    return parseJsonReply(text);
  }

  return null;
}
