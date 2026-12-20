"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateGradeAnalysis = generateGradeAnalysis;
// Server only: reads the API key. Not exported from index.ts, so it stays out of browser bundles.
const ai_metrics_1 = require("./ai-metrics");
const OPENAI_ENDPOINT = 'https://api.openai.com/v1/responses';
// Below the 30 s limit of the Next.js proxy, so the teacher sees our message, not a proxy error.
const REQUEST_TIMEOUT_MS = 25_000;
async function generateGradeAnalysis(input) {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey || apiKey === 'replace-with-a-new-secret-key') {
        throw Object.assign(new Error('Для ИИ-анализа задайте OPENAI_API_KEY на сервере.'), { status: 503 });
    }
    if (input.groups.length === 0) {
        throw Object.assign(new Error('Недостаточно данных для ИИ-анализа: нужны оценки хотя бы 5 учеников класса по одному предмету за завершённую неделю.'), { status: 422 });
    }
    const metrics = (0, ai_metrics_1.serializeAiMetrics)(input);
    const model = process.env.OPENAI_MODEL?.trim() || 'gpt-6-luna';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;
    try {
        response = await fetch(OPENAI_ENDPOINT, {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model,
                store: false,
                // Low effort keeps the answer within the timeout; older models reject this parameter.
                ...(/^gpt-[5-9]/.test(model) ? { reasoning: { effort: 'low' } } : {}),
                instructions: [
                    'Ты помощник учителя. Отвечай по-русски, кратко и конкретно.',
                    'Проанализируй недельную динамику оценок. Каждая группа (G1, G2…) — один класс по одному предмету. weeks: средний балл 0–10, число учеников и оценок; offset 0 — последняя завершённая неделя, −1 — предыдущая. lastWeekChange: у скольких учеников средний балл за неделю вырос или снизился минимум на 0,5.',
                    'Опиши динамику каждой группы, не смешивая их, устойчивые изменения и 2–4 практических шага для следующего урока.',
                    'Не угадывай причины изменений, способности, поведение или личные обстоятельства учеников. Не ставь диагнозы и не делай выводы по одной оценке.',
                    'Если данных мало или они отсутствуют, прямо скажи об этом и не выдумывай выводы. Если у группы нет недель с offset 0 или −1, скажи, что её данные устарели. Называй группы только их обозначениями, например G1: система заменит их названиями. Не используй Markdown-разметку.',
                    'Пиши для учителя, а не для программиста: не упоминай JSON и имена полей (offset, weeks, lastWeekChange, version). Вместо offset пиши «последняя завершённая неделя», «неделей раньше», «3 недели назад».',
                    'Структура ответа: краткий вывод; что видно в данных; что можно попробовать на уроке; ограничения анализа.',
                ].join('\n'),
                input: `Тип оценивания: ${input.assessmentType}\nМетрики за последние недели (JSON): ${metrics}`,
                max_output_tokens: 2500,
            }),
            signal: controller.signal,
        });
    }
    catch {
        if (controller.signal.aborted) {
            throw Object.assign(new Error('ИИ не успел ответить. Повторите запрос.'), { status: 502 });
        }
        throw Object.assign(new Error('Не удалось связаться с сервисом ИИ. Проверьте подключение и повторите запрос.'), { status: 502 });
    }
    finally {
        clearTimeout(timer);
    }
    if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
            throw Object.assign(new Error('OpenAI отклонил API-ключ. Проверьте OPENAI_API_KEY на сервере.'), { status: 503 });
        }
        if (response.status === 429) {
            throw Object.assign(new Error('Лимит запросов OpenAI исчерпан. Проверьте лимит и баланс проекта API.'), { status: 503 });
        }
        if (response.status === 400 || response.status === 404) {
            throw Object.assign(new Error('OpenAI не принял запрос. Проверьте OPENAI_MODEL на сервере и доступ к этой модели.'), { status: 503 });
        }
        throw Object.assign(new Error('Сервис ИИ временно недоступен. Попробуйте позже.'), { status: 502 });
    }
    const payload = await response.json();
    const outputText = typeof payload.output_text === 'string'
        ? payload.output_text
        : payload.output?.flatMap(item => item.type === 'message' ? item.content ?? [] : [])
            .filter(part => part.type === 'output_text' && typeof part.text === 'string')
            .map(part => part.text)
            .join('\n');
    if (!outputText?.trim()) {
        throw Object.assign(new Error('ИИ не вернул текст анализа. Попробуйте повторить запрос.'), { status: 502 });
    }
    return { text: outputText.trim(), model };
}
