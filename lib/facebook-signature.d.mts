export function verifyFacebookSignature(rawBody: string, signatureHeader: string | null, appSecret: string | undefined): boolean;
export function facebookSignatureStatus(rawBody: string, signatureHeader: string | null, appSecret: string | undefined): string;
