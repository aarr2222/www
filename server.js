const express = require('express');
const dns = require('dns').promises;
const path = require('path');

const app = express();
const INTERNAL_PORT = 3000;

app.set('trust proxy', true);
app.use(express.json());

const netCache = new Map();
const recentLogCache = new Map();
const NET_CACHE_TTL = 10 * 60 * 1000;
const LOG_DEDUPE_TTL = 5 * 1000;

async function fetchWithTimeout(url, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'GalleryLogger/1.0' }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function getClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  const xRealIp = req.headers['x-real-ip'];
  const xff = req.headers['x-forwarded-for'];

  let rawIp = '不明';
  if (cfIp) {
    rawIp = Array.isArray(cfIp) ? cfIp[0] : cfIp;
  } else if (xff) {
    rawIp = Array.isArray(xff) ? xff[0] : xff.split(',')[0].trim();
  } else if (xRealIp) {
    rawIp = Array.isArray(xRealIp) ? xRealIp[0] : xRealIp;
  } else if (req.ip) {
    rawIp = req.ip;
  }

  return rawIp.replace(/^::ffff:/, '').trim();
}

async function resolveNetworkInfo(ip) {
  if (!ip || ip === '不明' || ip === '127.0.0.1' || ip === '::1') {
    return { ispDnsLabel: 'Localhost / 不明' };
  }

  const now = Date.now();
  const cached = netCache.get(ip);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const results = { ptr: null, isp: null, org: null, asn: null };

  try {
    const hostnames = await dns.reverse(ip);
    if (Array.isArray(hostnames) && hostnames.length > 0) {
      results.ptr = hostnames.join(', ');
    }
  } catch {}

  const whoData = await fetchWithTimeout(`https://ipwho.is/${encodeURIComponent(ip)}`);
  if (whoData && whoData.success !== false) {
    const conn = whoData.connection || {};
    if (conn.org) results.org = conn.org;
    if (conn.isp) results.isp = conn.isp;
    if (conn.asn) results.asn = `AS${conn.asn}`;
  }

  if (!results.org && !results.isp) {
    const apiCoData = await fetchWithTimeout(`https://ipapi.co/${encodeURIComponent(ip)}/json/`);
    if (apiCoData && !apiCoData.error) {
      if (apiCoData.org) results.org = apiCoData.org;
      if (apiCoData.asn && !results.asn) results.asn = apiCoData.asn;
    }
  }

  if (!results.org && !results.isp) {
    const ipApiData = await fetchWithTimeout(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,isp,org,as`
    );
    if (ipApiData && ipApiData.status === 'success') {
      if (ipApiData.org) results.org = ipApiData.org;
      if (ipApiData.isp) results.isp = ipApiData.isp;
      if (ipApiData.as && !results.asn) results.asn = ipApiData.as;
    }
  }

  const primaryName = results.org || results.isp || results.ptr || '不明';
  const extras = [];
  if (results.asn && !primaryName.includes(results.asn)) extras.push(results.asn);
  if (results.ptr && primaryName !== results.ptr) extras.push(`PTR: ${results.ptr}`);

  const ispDnsLabel = extras.length > 0
    ? `${primaryName} (${extras.join(' / ')})`
    : primaryName;

  const finalData = { ...results, ispDnsLabel };
  netCache.set(ip, { data: finalData, expiresAt: now + NET_CACHE_TTL });
  return finalData;
}

function formatJstDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${map.year}/${map.month}/${map.day} ${map.hour}:${map.minute}:${map.second}`;
}

async function sendAccessLog(req) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  const ip = getClientIp(req);
  const ua = req.headers['user-agent'] || '不明';

  const dedupeKey = `${ip}|${ua}`;
  const now = Date.now();
  const lastLogged = recentLogCache.get(dedupeKey);
  if (lastLogged && lastLogged > now) return;
  recentLogCache.set(dedupeKey, now + LOG_DEDUPE_TTL);

  const accessTime = formatJstDate(new Date());
  const netInfo = await resolveNetworkInfo(ip);

  const logText = [
    `access時間 ${accessTime}`,
    ``,
    `IP: ${ip}`,
    `ISP/DNS: ${netInfo.ispDnsLabel}`,
    `UA: ${ua}`
  ].join('\n');

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: `\`\`\`\n${logText}\n\`\`\``
      })
    });
  } catch (err) {
    console.error('Webhook送信エラー:', err);
  }
}

app.get('/', (req, res) => {
  sendAccessLog(req).catch(() => {});
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.post('/api/log', async (req, res) => {
  await sendAccessLog(req);
  res.json({ ok: true });
});

app.listen(INTERNAL_PORT, '127.0.0.1', () => {
  console.log(`Internal Node server running on 127.0.0.1:${INTERNAL_PORT}`);
});
