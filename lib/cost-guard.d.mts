export const DAILY_REQUEST_LIMIT: number;
export const MONTHLY_REQUEST_LIMIT: number;
export function allowedFreeRoute(id: string, config: {enabled?: boolean; apiKey?: string} | undefined): boolean;
export function billingIsDisabled(info: {billingEnabled?: boolean; billingAccountName?: string} | undefined): boolean;
export function freeRouterBody(messages: {role: string; content: string}[], maxTokens: number): {model: string; messages: {role: string; content: string}[]; max_tokens: number; temperature: number; provider: {max_price: {prompt: number; completion: number; request: number; image: number}}};
