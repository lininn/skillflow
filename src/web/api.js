export async function api(path, options = {}, allowError = false) {
  let response;
  try {
    response = await fetch(path, {
      method: options.method || 'GET',
      headers: { 'content-type': 'application/json' },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : '网络请求失败');
  }

  const payload = await readPayload(response);
  if (!allowError && !response.ok) {
    throw new Error(payload.error || response.statusText);
  }
  return payload;
}

async function readPayload(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}
