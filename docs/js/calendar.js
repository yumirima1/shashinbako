// 大会の締切を、スマホのカレンダーに入れるための形（iCalendar）。サーバーと見本の両方で使う
const esc = s => String(s).replace(/[\\;,]/g, c => '\\' + c).replace(/\r?\n/g, '\\n'), flat = ymd => ymd.replaceAll('-', '');
const next = ymd => new Date(Date.parse(ymd + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
// 1行は75バイトまで。長い行は、次の行の頭に空白を置いて続ける
const fold = line => { const out = []; let n = 0, s = ''; for (const c of line) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { out.push(s); s = ' '; n = 1; } s += c; n += b; } return [...out, s].join('\r\n'); };
const memo = c => [c.theme && `テーマ「${c.theme}」`, '応募のしかたは公式ページで確かめてください。', c.url].filter(Boolean).join('\n');
export function ics(c, now = Date.now()) {
  const alarm = when => ['BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc('締切：' + c.name)}`), 'TRIGGER:' + when, 'END:VALARM'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//shashinbako//JA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${c.id}@shashinbako`, 'DTSTAMP:' + new Date(now).toISOString().replace(/[-:]|\.\d+/g, ''),
    'DTSTART;VALUE=DATE:' + flat(c.end), 'DTEND;VALUE=DATE:' + flat(next(c.end)), fold('SUMMARY:' + esc('締切：' + c.name)), fold('DESCRIPTION:' + esc(memo(c))), fold('URL:' + c.url), 'TRANSP:TRANSPARENT',
    ...alarm('-P6DT6H'), ...alarm('-PT6H'), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'); // 1週間前と前の日の、夕方6時に知らせる
}
export const google = c => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: '締切：' + c.name, dates: `${flat(c.end)}/${flat(next(c.end))}`, details: memo(c) });
