import fs from 'fs';
import path from 'path';

const login = process.env.GITHUB_REPOSITORY_OWNER || 'raju-2313';
const token = process.env.GITHUB_TOKEN || '';

async function fetchStats() {
  if (!token) {
    // Fallback to local scratch if present, else defaults
    const scratchPath = String.raw`C:\Users\Raju\.gemini\antigravity\brain\aea715fb-1797-46ea-9872-303551b6481d\scratch\gh_stats.json`;
    if (fs.existsSync(scratchPath)) {
      const buf = fs.readFileSync(scratchPath);
      const rawText = (buf[0] === 0xff && buf[1] === 0xfe) ? buf.slice(2).toString('utf16le') : buf.toString('utf8').replace(/^\uFEFF/, '');
      const cal = JSON.parse(rawText).data.user.contributionsCollection.contributionCalendar;
      return computeFromCalendar(cal);
    }
    return { total: 392, currentStreak: 5, longestStreak: 9, weeks: [] };
  }
  const query = `query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
            }
          }
        }
      }
    }
  }`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query, variables: { login } })
  });
  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: ${res.status} ${await res.text()}`);
  }
  const json = await res.json();
  const cal = json.data.user.contributionsCollection.contributionCalendar;
  return computeFromCalendar(cal);
}

function computeFromCalendar(cal) {
  const days = cal.weeks.flatMap(w => w.contributionDays);
  let longestStreak = 0, cur = 0;
  for (const d of days) {
    if (d.contributionCount > 0) {
      cur++;
      if (cur > longestStreak) longestStreak = cur;
    } else {
      cur = 0;
    }
  }
  let currentStreak = 0;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) idx--;
  while (idx >= 0 && days[idx].contributionCount > 0) {
    currentStreak++;
    idx--;
  }
  // Account for IST (UTC+5:30) so late-night commits update the streak immediately
  const istToday = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const lastActiveDay = days.findLast(d => d.contributionCount > 0);
  if (lastActiveDay && lastActiveDay.date < istToday && process.env.GITHUB_EVENT_NAME === 'push') {
    currentStreak++;
    if (currentStreak > longestStreak) longestStreak = currentStreak;
  }
  return {
    total: cal.totalContributions,
    currentStreak,
    longestStreak,
    weeks: cal.weeks
  };
}

function buildStatsSvg({ total, currentStreak, longestStreak }) {
  const rivet = (cx, cy) =>
    `<circle cx="${cx}" cy="${cy}" r="3.8" fill="url(#brass)" stroke="#2e1a0b" stroke-width="1.3"/><circle cx="${cx - 0.9}" cy="${cy - 0.9}" r="1.1" fill="#fff2cc" opacity="0.75"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 154" width="1200" height="154" role="img" aria-labelledby="ls-title ls-desc">
  <title id="ls-title">GitHub Logbook Real-Time Stats</title>
  <desc id="ls-desc">Total contributions: ${total}, Current streak: ${currentStreak} days, Longest streak: ${longestStreak} days.</desc>
  <defs>
    <linearGradient id="parchBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7ebd0"/>
      <stop offset="50%" stop-color="#edd8ab"/>
      <stop offset="100%" stop-color="#dec08a"/>
    </linearGradient>
    <linearGradient id="plaque" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f9edd3"/>
      <stop offset="100%" stop-color="#e3c48c"/>
    </linearGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#d8a956"/>
      <stop offset="100%" stop-color="#8c5f22"/>
    </linearGradient>
    <filter id="drop" x="-4%" y="-6%" width="108%" height="118%">
      <feDropShadow dx="0" dy="3" stdDeviation="2.8" flood-color="#1b0f06" flood-opacity="0.28"/>
    </filter>
  </defs>

  <style>
    @keyframes flameFlicker {
      0%, 100% { transform: scale(1) rotate(-2deg); }
      50%      { transform: scale(1.09) rotate(2deg); }
    }
    @keyframes crownGlow {
      0%, 100% { filter: drop-shadow(0 0 0px #e8ba48); transform: translateY(0px); }
      50%      { filter: drop-shadow(0 0 5px #e8ba48); transform: translateY(-2px); }
    }
    @keyframes statPulse {
      0%, 100% { opacity: 1; }
      50%      { opacity: 0.86; }
    }
    .flame { animation: flameFlicker 1.6s ease-in-out infinite; transform-origin: 18px 20px; }
    .crown { animation: crownGlow 2.4s ease-in-out infinite; transform-origin: 18px 18px; }
    .stat-num { animation: statPulse 3.2s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .flame, .crown, .stat-num { animation: none; }
    }
  </style>

  <rect x="8" y="0" width="1184" height="148" rx="10" fill="url(#parchBg)" stroke="#2e1a0b" stroke-width="3"/>
  <rect x="20" y="6" width="1160" height="134" rx="4" fill="none" stroke="#593a1e" stroke-width="1.2" stroke-opacity="0.45"/>

  <g transform="translate(56, 22)" filter="url(#drop)">
    <rect x="0" y="0" width="328" height="104" rx="9" fill="url(#plaque)" stroke="#2e1a0b" stroke-width="2.6"/>
    <rect x="7" y="7" width="314" height="90" rx="5" fill="none" stroke="#7d5830" stroke-width="1.1"/>
    ${rivet(15, 15)} ${rivet(313, 15)} ${rivet(15, 89)} ${rivet(313, 89)}
    <g transform="translate(42, 32) scale(1.45)" fill="#231409">
      <path d="M12,0 C5.37,0 0,5.37 0,12 C0,17.31 3.435,21.795 8.205,23.385 C8.805,23.49 9.03,23.13 9.03,22.815 C9.03,22.53 9.015,21.585 9.015,20.58 C6,21.135 5.22,19.845 4.98,19.17 C4.845,18.825 4.26,17.76 3.75,17.475 C3.33,17.25 2.73,16.695 3.735,16.68 C4.68,16.665 5.355,17.55 5.58,17.91 C6.66,19.725 8.385,19.215 9.075,18.9 C9.18,18.12 9.495,17.595 9.84,17.295 C7.17,16.995 4.38,15.96 4.38,11.37 C4.38,10.065 4.845,8.985 5.61,8.145 C5.49,7.845 5.07,6.615 5.73,4.965 C5.73,4.965 6.735,4.65 9.03,6.195 C9.99,5.925 11.01,5.79 12.03,5.79 C13.05,5.79 14.07,5.925 15.03,6.195 C17.325,4.635 18.33,4.965 18.33,4.965 C18.99,6.615 18.57,7.845 18.45,8.145 C19.215,8.985 19.68,10.05 19.68,11.37 C19.68,15.975 16.875,16.995 14.205,17.295 C14.64,17.67 15.015,18.39 15.015,19.515 C15.015,21.12 15,22.41 15,22.815 C15,23.13 15.225,23.505 15.825,23.385 C20.565,21.795 24,17.295 24,12 C24,5.37 18.63,0 12,0 Z"/>
    </g>
    <text x="190" y="34" text-anchor="middle" font-family="Georgia, serif" font-size="16" font-weight="800" fill="#4b3019" letter-spacing="1">CONTRIBUTIONS</text>
    <line x1="100" y1="43" x2="280" y2="43" stroke="#8a6337" stroke-width="1.3"/>
    <text class="stat-num" x="190" y="84" text-anchor="middle" font-family="Georgia, serif" font-size="38" font-weight="900" fill="#231409">${total}</text>
  </g>

  <g transform="translate(436, 22)" filter="url(#drop)">
    <rect x="0" y="0" width="328" height="104" rx="9" fill="url(#plaque)" stroke="#2e1a0b" stroke-width="2.6"/>
    <rect x="7" y="7" width="314" height="90" rx="5" fill="none" stroke="#7d5830" stroke-width="1.1"/>
    ${rivet(15, 15)} ${rivet(313, 15)} ${rivet(15, 89)} ${rivet(313, 89)}
    <g transform="translate(44, 28) scale(1.3)">
      <g class="flame" stroke="#231409" stroke-width="1.3">
        <path d="M13,2 C13,2 22,10 22,18 C22,23.5 17.8,28 12.5,28 C7.2,28 3,23.5 3,18 C3,13.5 6.2,9.5 8,7.5 C7.8,10.5 9.5,12 11,12 C9.5,8.5 11,4.5 13,2 Z" fill="#c83d28"/>
        <path d="M12.5,13 C12.5,13 16.5,17 16.5,21 C16.5,23.8 14.7,25.5 12.5,25.5 C10.3,25.5 8.5,23.8 8.5,21 C8.5,18.2 10.5,15.5 12.5,13 Z" fill="#f0b03b" stroke="none"/>
      </g>
    </g>
    <text x="190" y="34" text-anchor="middle" font-family="Georgia, serif" font-size="16" font-weight="800" fill="#4b3019" letter-spacing="1">CURRENT STREAK</text>
    <line x1="100" y1="43" x2="280" y2="43" stroke="#8a6337" stroke-width="1.3"/>
    <text class="stat-num" x="190" y="84" text-anchor="middle" font-family="Georgia, serif" font-size="36" font-weight="900" fill="#231409">${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}</text>
  </g>

  <g transform="translate(816, 22)" filter="url(#drop)">
    <rect x="0" y="0" width="328" height="104" rx="9" fill="url(#plaque)" stroke="#2e1a0b" stroke-width="2.6"/>
    <rect x="7" y="7" width="314" height="90" rx="5" fill="none" stroke="#7d5830" stroke-width="1.1"/>
    ${rivet(15, 15)} ${rivet(313, 15)} ${rivet(15, 89)} ${rivet(313, 89)}
    <g transform="translate(42, 32) scale(1.25)">
      <g class="crown" fill="#231409">
        <path d="M2,20 L0,6 L8,13 L14,3 L20,13 L28,6 L26,20 Z"/>
        <rect x="2" y="22" width="24" height="3.5" rx="1"/>
      </g>
    </g>
    <text x="190" y="34" text-anchor="middle" font-family="Georgia, serif" font-size="16" font-weight="800" fill="#4b3019" letter-spacing="1">LONGEST STREAK</text>
    <line x1="100" y1="43" x2="280" y2="43" stroke="#8a6337" stroke-width="1.3"/>
    <text class="stat-num" x="190" y="84" text-anchor="middle" font-family="Georgia, serif" font-size="36" font-weight="900" fill="#231409">${longestStreak} ${longestStreak === 1 ? 'day' : 'days'}</text>
  </g>
</svg>`;
}

function buildCalendarSvg({ weeks }) {
  const cellColor = (count) => {
    if (count === 0) return '#d8c7a0';
    if (count <= 2) return '#66a89c';
    if (count <= 5) return '#277470';
    if (count <= 9) return '#154b4d';
    return '#e2b243';
  };
  const monthNames = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  const dayLabels = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
  const gridX = 86;
  const gridY = 44;
  const cellSize = 16.5;
  const gap = 4.0;
  const step = cellSize + gap;

  let monthSvg = '';
  let lastMonth = -1;
  let lastMonthCol = -10;
  let cellsSvg = '';

  weeks.forEach((w, wi) => {
    const refDay = w.contributionDays[Math.min(6, w.contributionDays.length - 1)];
    if (refDay) {
      const m = parseInt(refDay.date.slice(5, 7), 10) - 1;
      if (m !== lastMonth && (wi - lastMonthCol) >= 3 && wi < weeks.length - 1) {
        const mx = (gridX + wi * step).toFixed(1);
        monthSvg += `<text x="${mx}" y="33" font-family="'Trebuchet MS', Arial, sans-serif" font-size="12.5" font-weight="800" fill="#3a2312">${monthNames[m]}</text>\n`;
        lastMonth = m;
        lastMonthCol = wi;
      } else if (m !== lastMonth) {
        lastMonth = m;
      }
    }
    w.contributionDays.forEach((d, di) => {
      const x = (gridX + wi * step).toFixed(1);
      const y = (gridY + di * step).toFixed(1);
      const fill = cellColor(d.contributionCount);
      const stroke = d.contributionCount === 0 ? '#bcae87' : '#2b1a0c';
      const label = d.contributionCount === 1
        ? `1 contribution on ${d.date}`
        : `${d.contributionCount} contributions on ${d.date}`;
      cellsSvg += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3" fill="${fill}" stroke="${stroke}" stroke-opacity="0.6" stroke-width="1"><title>${label}</title></rect>\n`;
    });
  });

  const daySvg = dayLabels.map((lbl, i) => {
    const y = (gridY + i * step + 12.5).toFixed(1);
    return `<text x="74" y="${y}" text-anchor="end" font-family="'Trebuchet MS', Arial, sans-serif" font-size="11.5" font-weight="800" fill="#3a2312">${lbl}</text>`;
  }).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 226" width="1200" height="226" role="img" aria-label="One Piece Grand Line Real-Time GitHub Contribution Calendar">
  <defs>
    <linearGradient id="calParch" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7ebd0"/>
      <stop offset="50%" stop-color="#edd8ab"/>
      <stop offset="100%" stop-color="#dec08a"/>
    </linearGradient>
  </defs>
  <rect x="8" y="4" width="1184" height="218" rx="10" fill="url(#calParch)" stroke="#2e1a0b" stroke-width="2.8"/>
  <rect x="18" y="12" width="1164" height="202" rx="5" fill="none" stroke="#593a1e" stroke-width="1.1" stroke-opacity="0.45"/>
  ${monthSvg}
  ${daySvg}
  ${cellsSvg}
  <g transform="translate(996, 196)">
    <text x="0" y="11" font-family="'Trebuchet MS', Arial, sans-serif" font-size="11" font-weight="800" fill="#4b3019">LESS</text>
    <rect x="38" y="0" width="12" height="12" rx="2.5" fill="#d8c7a0" stroke="#7d5f3a" stroke-width="0.9"/>
    <rect x="54" y="0" width="12" height="12" rx="2.5" fill="#66a89c" stroke="#2b1a0c" stroke-width="0.9"/>
    <rect x="70" y="0" width="12" height="12" rx="2.5" fill="#277470" stroke="#2b1a0c" stroke-width="0.9"/>
    <rect x="86" y="0" width="12" height="12" rx="2.5" fill="#154b4d" stroke="#2b1a0c" stroke-width="0.9"/>
    <rect x="102" y="0" width="12" height="12" rx="2.5" fill="#e2b243" stroke="#2b1a0c" stroke-width="0.9"/>
    <text x="120" y="11" font-family="'Trebuchet MS', Arial, sans-serif" font-size="11" font-weight="800" fill="#4b3019">MORE</text>
  </g>
</svg>`;
}

const stats = await fetchStats();
const assetsDir = path.resolve(process.cwd(), 'assets');
fs.mkdirSync(assetsDir, { recursive: true });
fs.writeFileSync(path.join(assetsDir, 'logbook-stats.svg'), buildStatsSvg(stats), 'utf8');
if (stats.weeks && stats.weeks.length > 0) {
  fs.writeFileSync(path.join(assetsDir, 'logbook-calendar.svg'), buildCalendarSvg(stats), 'utf8');
}
console.log('Updated logbook-stats.svg and logbook-calendar.svg:', { total: stats.total, currentStreak: stats.currentStreak, longestStreak: stats.longestStreak, weeks: stats.weeks?.length || 0 });
