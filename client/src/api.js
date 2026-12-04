async function handle(r) {
  const data = await r.json();
  if (data.error) throw new Error(data.error);
  return data;
}

export const get = url => fetch(url).then(handle);
export const post = (url, body) =>
  fetch(url, { method: 'POST', body: JSON.stringify(body) }).then(handle);
