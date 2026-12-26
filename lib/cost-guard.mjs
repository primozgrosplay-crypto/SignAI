export const DAILY_REQUEST_LIMIT = 50;
export const MONTHLY_REQUEST_LIMIT = 1000;

// Gemini additionally requires server-side billing verification before use.
export function allowedFreeRoute(id, config) {
  return (id === 'openrouter' || id === 'gemini') && Boolean(config?.enabled && config?.apiKey);
}
export function billingIsDisabled(info) {
  return info?.billingEnabled === false && !info?.billingAccountName;
}
export function freeRouterBody(messages, maxTokens) {
  return {
    model: 'openrouter/free',
    messages,
    max_tokens: maxTokens,
    temperature: 0.35,
    provider: {max_price: {prompt: 0, completion: 0, request: 0, image: 0}},
  };
}
