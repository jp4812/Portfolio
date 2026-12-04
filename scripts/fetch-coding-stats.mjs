import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const output = new URL('../data/coding-stats.json', import.meta.url);
const displayTimeZone = 'Asia/Kolkata';
const indiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: displayTimeZone });
const dayMs = 86_400_000;
const now = new Date();
const timestamp = now.toISOString();
const today = indiaDate.format(now);
const [year, month, day] = today.split('-').map(Number);
const anniversaryDay = Math.min(day, new Date(Date.UTC(year - 1, month, 0)).getUTCDate());
const start = new Date(Date.UTC(year - 1, month - 1, anniversaryDay) + dayMs).toISOString().slice(0, 10);
const utcToday = timestamp.slice(0, 10);
const utcYear = now.getUTCFullYear();
const calendarYears = [...new Set([Number(start.slice(0, 4)), utcYear])].filter(value => value <= utcYear);
const leetcodeHandle = 'emmi_2204';
const codeforcesHandle = 'jemil_4812';
const isCount = value => Number.isSafeInteger(value) && value >= 0;

let nextCodeforcesRequest = 0;

async function requestJson(label, url, { options, codeforces = false } = {}) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    let retryDelay = attempt * 2100;
    let retry = true;
    let reason;
    if (codeforces) {
      await delay(Math.max(0, nextCodeforcesRequest - Date.now()));
      nextCodeforcesRequest = Date.now() + 2100;
    }
    try {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(12_000) });
      if (!response.ok) {
        reason = `HTTP ${response.status}`;
        retry = [408, 425, 429].includes(response.status) || response.status >= 500;
        const wait = response.headers.get('retry-after');
        if (wait) {
          const seconds = Number(wait);
          const waitMs = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(wait) - Date.now();
          if (Number.isFinite(waitMs)) {
            retryDelay = Math.max(retryDelay, waitMs);
            if (retryDelay > 60_000) retry = false;
          }
        }
        await response.body?.cancel().catch(() => {});
      } else {
        const data = await response.json();
        if (!codeforces || (data?.status === 'OK' && Array.isArray(data.result))) return data;
        retry = /limit exceeded/i.test(data?.comment ?? '');
        reason = retry ? 'API rate limit' : 'invalid API result';
      }
    } catch (error) {
      reason = ['TimeoutError', 'AbortError'].includes(error.name) ? 'request timed out'
        : error instanceof SyntaxError ? 'invalid JSON response' : 'network request failed';
    }
    if (!retry || attempt === 3) throw new Error(`${label}: ${reason}`);
    console.warn(`${label}: ${reason}. Retrying (${attempt}/2).`);
    await delay(retryDelay);
  }
}

function readLeetCodeCalendar(value, calendarYear) {
  if (typeof value !== 'string') throw new Error('missing submissionCalendar');
  const entries = JSON.parse(value);
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw new Error('invalid calendar');
  const days = {};
  for (const [stamp, count] of Object.entries(entries)) {
    const date = new Date(Number(stamp) * 1000);
    if (!/^\d+$/.test(stamp) || !Number.isFinite(date.getTime()) || !isCount(count)) {
      throw new Error('invalid daily submissions');
    }
    if (date.getUTCFullYear() !== calendarYear) continue;
    // These are already daily buckets, so their submissions cannot be rebucketed to IST.
    const dateKey = date.toISOString().slice(0, 10);
    if (dateKey >= start && dateKey <= utcToday && count) days[dateKey] = count;
  }
  return {
    days: Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b))),
    from: start > `${calendarYear}-01-01` ? start : `${calendarYear}-01-01`,
    through: calendarYear === utcYear ? utcToday : `${calendarYear}-12-31`,
    lastSuccessfulAt: timestamp,
  };
}

async function leetCode() {
  const calendarFields = calendarYears.map(value => `y${value}: userCalendar(year: ${value}) { submissionCalendar }`);
  const response = await requestJson('LeetCode GraphQL', 'https://leetcode.com/graphql', {
    options: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: `https://leetcode.com/u/${leetcodeHandle}/` },
      body: JSON.stringify({
        query: `query PortfolioStats($username: String!) {
          matchedUser(username: $username) {
            submitStats { acSubmissionNum { difficulty count } }
            ${calendarFields.join('\n')}
          }
        }`,
        variables: { username: leetcodeHandle },
      }),
    },
  });
  const user = response?.data?.matchedUser;
  if (!user) throw new Error('LeetCode: profile response unavailable');
  const result = { calendars: {} };
  const rows = user.submitStats?.acSubmissionNum;
  const count = difficulty => Array.isArray(rows) ? rows.find(row => row?.difficulty === difficulty)?.count : undefined;
  const total = count('All');
  const breakdown = Object.fromEntries(['Easy', 'Medium', 'Hard'].map(value => [value, count(value)]));
  const counts = Object.values(breakdown);
  if (isCount(total) && counts.every(isCount) && counts.reduce((sum, value) => sum + value, 0) === total) {
    result.solved = { total, breakdown, lastSuccessfulAt: timestamp };
  } else {
    console.warn('LeetCode: solved counts missing or inconsistent. Keeping saved counts.');
  }

  for (const calendarYear of calendarYears) {
    try {
      result.calendars[calendarYear] = readLeetCodeCalendar(user[`y${calendarYear}`]?.submissionCalendar, calendarYear);
    } catch {
      console.warn(`LeetCode: calendar for ${calendarYear} unavailable. Keeping saved activity.`);
    }
  }
  return result;
}

async function codeforces(method, query) {
  const url = new URL(`https://codeforces.com/api/user.${method}`);
  url.search = new URLSearchParams(query);
  return (await requestJson(`Codeforces user.${method}`, url, { codeforces: true })).result;
}

async function codeforcesProfile() {
  const [user] = await codeforces('info', { handles: codeforcesHandle });
  if (user?.handle?.toLowerCase() !== codeforcesHandle) throw new Error('Codeforces: profile response unavailable');
  return {
    rating: Number.isInteger(user.rating) ? user.rating : null,
    maxRating: Number.isInteger(user.maxRating) ? user.maxRating : null,
    rank: typeof user.rank === 'string' ? user.rank : null,
    lastSuccessfulAt: timestamp,
  };
}

async function codeforcesHistory() {
  const pageSize = 1000;
  const cutoff = Date.parse(`${start}T00:00:00+05:30`);
  const solved = new Set();
  const seen = new Set();
  const days = {};
  for (let from = 1; ; from += pageSize) {
    const page = await codeforces('status', { handle: codeforcesHandle, from, count: pageSize });
    if (page.length === 0) break;
    const before = seen.size;
    for (const submission of page) {
      const { id, creationTimeSeconds, verdict, problem } = submission ?? {};
      if (!isCount(id) || !isCount(creationTimeSeconds)) throw new Error('Codeforces: invalid submission');
      if (seen.has(id)) continue;
      seen.add(id);
      if (verdict === 'OK') {
        if (!problem?.index || !(problem.contestId ?? problem.problemsetName ?? problem.name)) {
          throw new Error('Codeforces: missing accepted problem identifier');
        }
        const source = problem.contestId ?? problem.problemsetName ?? problem.name;
        solved.add(JSON.stringify([source, problem.index]));
      }
      const time = creationTimeSeconds * 1000;
      if (time >= cutoff && time <= now.getTime()) {
        const key = indiaDate.format(time);
        days[key] = (days[key] ?? 0) + 1;
      }
    }
    if (seen.size === before) throw new Error('Codeforces: pagination returned a duplicate page');
    if (page.length < pageSize) break;
  }
  return {
    total: solved.size,
    lastSuccessfulAt: timestamp,
    calendar: { days: Object.fromEntries(Object.entries(days).sort()), from: start, through: today },
  };
}

async function keepOnFailure(task, previous) {
  try {
    return await task();
  } catch (error) {
    console.warn(`${error.message}. Keeping existing data if available.`);
    return previous;
  }
}

async function main() {
  let previousText;
  try {
    previousText = await readFile(output, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const previous = previousText === undefined ? {} : JSON.parse(previousText);
  const [lc, cf] = await Promise.all([
    keepOnFailure(leetCode),
    (async () => {
      const profile = await keepOnFailure(codeforcesProfile, previous.codeforces?.profile);
      const history = await keepOnFailure(codeforcesHistory, previous.codeforces?.history);
      return { profile, history };
    })(),
  ]);

  const updated = lc?.solved || Object.keys(lc?.calendars ?? {}).length ||
    cf.history?.lastSuccessfulAt === timestamp || cf.profile?.lastSuccessfulAt === timestamp;
  if (!updated) {
    console.warn('No fresh data received. Cache left unchanged.');
    return;
  }

  const calendars = Object.fromEntries(Object.entries({
    ...previous.leetcode?.calendars, ...lc?.calendars,
  }).filter(([key]) => Number(key) >= Number(start.slice(0, 4))));
  const complete = lc?.solved && calendarYears.every(value => lc.calendars[value]) &&
    cf.profile?.lastSuccessfulAt === timestamp && cf.history?.lastSuccessfulAt === timestamp;
  const lastSuccess = (...values) => values.filter(Boolean).sort().at(-1);
  const data = {
    schemaVersion: 1,
    displayTimeZone,
    leetcodeCalendarTimeZone: 'UTC',
    freshness: {
      lastSuccessfulAt: timestamp,
      lastCompleteAt: complete ? timestamp : previous.freshness?.lastCompleteAt ?? null,
      leetcodeLastSuccessfulAt: lastSuccess(lc?.solved?.lastSuccessfulAt,
        ...Object.values(lc?.calendars ?? {}).map(value => value.lastSuccessfulAt),
        previous.freshness?.leetcodeLastSuccessfulAt) ?? null,
      codeforcesLastSuccessfulAt: lastSuccess(cf.profile?.lastSuccessfulAt, cf.history?.lastSuccessfulAt) ?? null,
    },
    leetcode: { solved: lc?.solved ?? previous.leetcode?.solved, calendars },
    codeforces: cf,
  };
  const formatted = JSON.stringify(data, null, 2) + '\n';
  if (formatted === previousText) return;
  const temporary = new URL('./.coding-stats.json.tmp', output);
  await mkdir(new URL('.', output), { recursive: true });
  await writeFile(temporary, formatted);
  await rename(temporary, output);
  console.log(`Updated coding statistics (${complete ? 'both platforms' : 'partial refresh'}).`);
}

await main();
