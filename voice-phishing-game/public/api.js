// 서버에 묻는다. S3용 게임에서는 scripts/build-s3.js가 이 파일을 브라우저용으로 바꾼다.
export async function api(path, body) {
  const res = await fetch(path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
