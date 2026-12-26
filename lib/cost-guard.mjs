export const DAILY_REQUEST_LIMIT = 50;
export const MONTHLY_REQUEST_LIMIT = 1000;

// Strict mode only permits the free text router. Other providers may bill even
// when a particular account currently has a free allowance.
export function allowedFreeRoute(id, config) {
  return id === 'openrouter' && Boolean(config?.enabled && config?.apiKey);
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
