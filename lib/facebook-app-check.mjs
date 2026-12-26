// Meta's app subscriptions endpoint requires an app access token.
export async function checkFacebookAppSecret(appId, appSecret, fetcher = fetch) {
  if (!appId || !appSecret) return 'not_configured';
  try {
    const response = await fetcher('https://graph.facebook.com/v24.0/' + encodeURIComponent(appId) + '/subscriptions', {
      headers: {Authorization: 'Bearer ' + appId + '|' + appSecret},
      signal: AbortSignal.timeout(4000),
      redirect: 'error',
      cache: 'no-store'
    });
    const data = await response.json();
    if (response.ok && Array.isArray(data.data)) return 'accepted';
    if (data.error?.code === 190 || data.error?.code === 102) return 'rejected';
    return 'inconclusive';
  } catch {
    return 'unavailable';
  }
}
