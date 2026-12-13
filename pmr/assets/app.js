'use strict';
/* stc COW PMR workspace.
   Data layer, permissions, calculations and write behaviour are unchanged from the previous release:
   Supabase password sign-in, regional access enforced by RLS / security-definer RPCs, and
   pass rate = PASS ÷ (PASS + FAIL). Only the presentation layer was rebuilt. */

const API = 'https://vtsqazxhszbmwiswthgt.supabase.co';
const KEY = 'sb_publishable_4KjgwIbzTvjOVcqz0AB7Eg_5rJLruG3';
const $ = id => document.getElementById(id);

/* ---------- DOM helpers (text only; data never goes through innerHTML) ---------- */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'disabled', 'hidden'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return el;
}
const NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  return el;
}
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  chart: '<path d="M4 20V11M10 20V4M16 20v-6M22 20H2"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  hex: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><path d="M12 12V7M12 12l4.3 2.5M12 12l-4.3 2.5"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.4-.8-1.3-1.2-2.5-1.2-1.5 0-2.5.7-2.5 1.8 0 2.6 5 1.2 5 3.8 0 1.1-1.1 1.9-2.5 1.9-1.2 0-2.2-.5-2.6-1.3M12 6.5V8M12 16v1.5"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0 5 5l-9.4 9.4a2.1 2.1 0 0 1-3-3z"/><path d="M14.7 6.3l-3-3"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  steps: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="12" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.5 6H13a3 3 0 0 1 3 3v.5M8.5 18H13a3 3 0 0 0 3-3v-.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  inbox: '<path d="M3.5 13l2.6-7.2A2 2 0 0 1 8 4.5h8a2 2 0 0 1 1.9 1.3L20.5 13v5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M3.5 13h5l1.2 2.5h4.6L15.5 13h5"/>'
};
function icon(name) {
  const s = svgEl('svg', { class: 'i', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  s.innerHTML = ICONS[name] || '';
  return s;
}

/* ---------- formatting ---------- */
const number = new Intl.NumberFormat('en');
const pct = v => v == null ? '—' : number.format(Math.round(Number(v) * 1000) / 10) + '%';
const count = v => v == null ? '—' : number.format(v);
const label = v => v?.replaceAll('_', ' ') ?? '—';
const distinct = values => [...new Set(values)].sort();
const total = (rows, f) => rows.reduce((s, r) => s + Number(r[f] ?? 0), 0);
const districtKey = v => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
const rate = rows => { const p = total(rows, 'pass'), f = total(rows, 'fail'); return p + f ? p / (p + f) : null; };
const monthKey = v => {
  const s = String(v ?? '');
  if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7);
  const d = new Date('1 ' + s + ' UTC');
  return Number.isNaN(d.valueOf()) ? '' : d.toISOString().slice(0, 7);
};
const monthLabel = k => k ? new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(k + '-01T00:00Z')) : 'All months';
const todayRiyadh = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const fmtDate = v => v ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(v + 'T00:00:00Z')) : '—';

/* ---------- state ---------- */
let data = null, session = null;
const ui = { dim: '', status: '', overdue: false, findStatus: '', regSite: '', regResult: '' };
let tstate = {};
let activeEdit = null, saving = false;
let registerPage = 0, registerKey = '', registerSeq = 0, regCache = new Map();
const registerPageSize = 50, trackerPageSize = 25;

const VIEWS = {
  overview: { group: 'Performance', title: 'Overview', icon: 'grid', month: true, lede: 'ETL pass rate, failures and closure for the selected reporting period.' },
  etl: { group: 'Performance', title: 'ETL Performance', icon: 'chart', month: true, lede: 'PASS and FAIL results by region and district, with the change from the previous month.' },
  sites: { group: 'Performance', title: 'Site Performance', icon: 'pin', month: true, lede: 'Find a site by ID and review its ETL counts for the selected month.' },
  register: { group: 'Performance', title: 'ETL Register', icon: 'list', month: true, lede: 'Individual ETL tests for the selected month or all months.' },
  equipment: { group: 'Resolution', title: 'Equipment Resolution', icon: 'hex', month: true, noDistrict: true, lede: 'Open findings across six equipment systems. Select an axis to filter the tracker.' },
  capex: { group: 'Resolution', title: 'stc CAPEX', icon: 'coin', month: true, lede: 'Failed ETLs linked to Asset Management CAPEX requests, accountable to stc.' },
  opex: { group: 'Resolution', title: 'ACES OPEX', icon: 'wrench', month: true, lede: 'Failed ETLs linked to Asset Management OPEX requests, accountable to ACES.' },
  compliance: { group: 'Audit', title: 'Compliance', icon: 'shield', lede: 'November audit scores and work-order closure by district.' },
  findings: { group: 'Audit', title: 'Audit Findings', icon: 'flag', lede: 'Corrective actions, evidence and validation status.' },
};
const equipmentViews = ['equipment', 'capex', 'opex'];
const currentView = () => {
  const v = location.hash.startsWith('#pmr-') ? location.hash.slice(5) : '';
  return Object.hasOwn(VIEWS, v) ? v : 'overview';
};

/* ---------- network ---------- */
async function request(path, token, body, method = body ? 'POST' : 'GET') {
  const response = await fetch(API + path, {
    method,
    headers: { apikey: KEY, ...(method === 'PATCH' ? { Prefer: 'return=representation' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
    cache: 'no-store'
  });
  let result = null;
  if (response.status !== 204) { try { result = await response.json(); } catch { result = null; } }
  if (!response.ok) throw new Error(result?.msg || result?.message || result?.error_description || 'Request failed (' + response.status + ')');
  return result;
}
async function readPaged(path, token) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const page = await request(path + (path.includes('?') ? '&' : '?') + 'limit=500&offset=' + offset, token);
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}
const readSites = token => readPaged('/rest/v1/pmr_etl_site_counts?order=month,region,district,site', token);
const equipmentFields = 'id,site_id,region,issue_date,description,owner,mitigation_date,action_plan,status,dimensions,updated_at';
const readEquipment = token => readPaged('/rest/v1/pmr_findings?select=' + equipmentFields + '&order=id', token);

/* ---------- equipment rules ---------- */
const equipmentAxes = ['Gen', 'DC', 'HVAC', 'AC', 'FACP', 'SACP'];
const axisName = { Gen: 'Generator', DC: 'DC', HVAC: 'HVAC', AC: 'AC', FACP: 'FACP', SACP: 'SACP' };
const resolutionStatuses = ['Open', 'In Progress', 'Pending ACES', 'Pending stc', 'Closed'];
const classOf = r => /\bCAPEX\b/i.test(r.description ?? '') ? 'CAPEX' : /\bOPEX\b/i.test(r.description ?? '') ? 'OPEX' : 'Normal operation';
const isCapex = r => classOf(r) === 'CAPEX';
const accountable = r => isCapex(r) ? 'stc' : 'ACES';
const targetDate = r => isCapex(r) ? 'N/A' : r.mitigation_date;
const dimensionsOf = r => Array.isArray(r.dimensions) ? r.dimensions : [];
const overdue = (r, today) => !isCapex(r) && r.status !== 'Closed' && r.mitigation_date && r.mitigation_date < today;
const rollover = (r, today) => r.status !== 'Closed' && r.issue_date && r.issue_date.slice(0, 7) < today.slice(0, 7);

function aggregate(rows, keys) {
  const groups = new Map();
  for (const row of rows) {
    const id = JSON.stringify(keys.map(k => row[k]));
    const g = groups.get(id) ?? Object.fromEntries(keys.map(k => [k, row[k]]));
    for (const f of ['pass', 'fail', 'off_air', 'blank', 'other']) g[f] = (g[f] ?? 0) + Number(row[f] ?? 0);
    groups.set(id, g);
  }
  return [...groups.values()].map(r => ({ ...r, pass_rate: rate([r]) }));
}

/* ---------- small components ---------- */
const badge = (text, tone = '', plain = false) => h('span', { class: 'badge ' + tone + (plain ? ' plain' : '') }, text);
const resultBadge = v => {
  const k = String(v ?? '').toUpperCase();
  return badge(label(v), k === 'PASS' ? 'ok' : k === 'FAIL' ? 'bad' : k === 'OFF_AIR' ? 'off' : '');
};
const statusBadge = v => badge(v ?? '—', v === 'Closed' ? 'ok' : v === 'In Progress' ? 'info' : v ? 'warn' : 'off');
function delta(d, suffix = '') {
  if (d == null || !Number.isFinite(d)) return h('span', { class: 'delta flat' }, 'No prior month');
  const pp = Math.round(d * 1000) / 10;
  const cls = pp > 0 ? 'up' : pp < 0 ? 'down' : 'flat';
  return h('span', { class: 'delta ' + cls }, h('span', { 'aria-hidden': 'true' }, pp > 0 ? '▲' : pp < 0 ? '▼' : '■'), (pp > 0 ? '+' : pp < 0 ? '−' : '') + Math.abs(pp).toFixed(1) + ' pp' + (suffix ? ' ' + suffix : ''));
}
const kpi = (name, value, sub, cls = '') => h('div', { class: 'card kpi ' + cls }, h('span', { class: 'k' }, name), h('span', { class: 'v' }, value), sub ? h('span', { class: 's' }, sub) : null);
const panel = (title, sub, ...body) => h('section', { class: 'card' }, h('div', { class: 'card-h' }, h('div', {}, h('h2', {}, title), sub ? h('p', {}, sub) : null)), ...body);
function emptyState(title, hint, ...actions) {
  return h('div', { class: 'empty' }, icon('inbox'), h('h3', {}, title), hint ? h('p', {}, hint) : null, ...actions);
}
function options(id, values, all) {
  const select = $(id), previous = select.value;
  select.replaceChildren(...(all ? [new Option(all, '')] : []), ...values.map(v => new Option(label(v), v)));
  if ([...select.options].some(o => o.value === previous)) select.value = previous;
}
function announce(text) { $('live').textContent = ''; setTimeout(() => { $('live').textContent = text; }, 30); }
let toastTimer;
function toast(text) {
  const t = $('toast');
  t.textContent = text; t.hidden = false; announce(text);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
}

/* ---------- charts (CSS bars with printed values; colour is never the only signal) ---------- */
const COLORS = { pass: '#1a8f5f', fail: '#d12a3c', off: '#8b8794', blank: '#c4bccf', other: '#e39a00', purple: '#4f008c', lav: '#b995da' };
const monthSeries = keys => keys.map((k, i) => ({ name: monthLabel(k), color: ['#4f008c', '#b995da', '#8a4bc4', '#dccaee'][keys.length - 1 - i] ?? '#dccaee' }));
function chartCard(title, sub, o) {
  const { series, rows, format = count, max, stacked = false, onPick, pickHint } = o;
  const sums = rows.map(r => r.values.reduce((a, b) => a + (b || 0), 0));
  const top = stacked ? Math.max(1, ...sums) : (max ?? Math.max(1, ...rows.flatMap(r => r.values.map(v => v || 0))));
  const list = h('div', { class: 'clist' });
  rows.forEach((r, ri) => {
    const summary = r.values.map((v, i) => series[i].name + ' ' + format(v)).join(', ');
    const lab = h('span', { class: 'cl' }, r.name, r.hint ? h('small', {}, r.hint) : null);
    const bars = stacked
      ? h('span', { class: 'bars' },
        h('span', { class: 'track', 'aria-hidden': 'true' }, ...r.values.map((v, i) => h('i', { style: `width:${v ? v / top * 100 : 0}%;background:${series[i].color}`, title: series[i].name + ': ' + format(v) }))),
        h('span', { class: 'vals' }, r.values.map((v, i) => series[i].name + ' ' + format(v)).join(' · ')))
      : h('span', { class: 'bars' }, ...r.values.map((v, i) => h('span', { class: 'bar' },
        h('span', { class: 'track', 'aria-hidden': 'true' }, v == null ? null : h('i', { style: `width:${Math.min(100, v / top * 100)}%;background:${series[i].color}` })),
        h('span', { class: 'val' }, (series.length > 1 ? series[i].name + ' ' : '') + format(v)))));
    list.append(onPick
      ? h('button', { type: 'button', class: 'crow pick', 'aria-label': r.name + ': ' + summary + '. Select to filter.', onclick: () => onPick(r, ri) }, lab, bars)
      : h('div', { class: 'crow' }, lab, bars));
  });
  return panel(title, sub,
    series.length > 1 || stacked ? h('div', { class: 'legend' }, ...series.map(s => h('span', {}, h('i', { style: 'background:' + s.color }), s.name))) : null,
    rows.length ? list : emptyState('No data for this selection', 'Adjust the month, region or district filters.'),
    onPick && rows.length ? h('p', { class: 'pick-hint' }, pickHint ?? 'Select a row to filter this workspace.') : null);
}

/* ---------- tables ---------- */
function buildTable(columns, rows, { stack = false, sort = null, onSort = null, exportRows = rows, equipment = false } = {}) {
  const head = h('tr');
  for (const col of columns) {
    const th = h('th', { scope: 'col', class: [col.num ? 'num' : '', col.cls === 'act' ? 'act' : ''].join(' ').trim() });
    if (onSort && col.sortable !== false) {
      const on = sort && sort.key === col.key;
      th.setAttribute('aria-sort', on ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none');
      th.append(h('button', { type: 'button', class: 'th-sort', onclick: () => onSort(col) }, col.label, h('span', { class: 'arrow', 'aria-hidden': 'true' }, on ? (sort.dir > 0 ? '▲' : '▼') : '↕')));
    } else th.textContent = col.label;
    head.append(th);
  }
  const body = h('tbody');
  for (const row of rows) {
    const tr = h('tr');
    for (const col of columns) {
      const v = col.render ? col.render(row) : (row[col.key] ?? '—');
      const td = h('td', { class: [col.num ? 'num' : '', col.cls ?? ''].join(' ').trim(), 'data-label': col.label });
      if (v instanceof Node) td.append(v); else td.textContent = v;
      tr.append(td);
    }
    body.append(tr);
  }
  const table=h('table', { class: 'tbl' + (stack ? ' stack' : '') }, h('thead', {}, head), body);
  excelTables.set(table,{columns,rows:exportRows,equipment});
  return table;
}
function dataTable(id, o) {
  const st = tstate[id] ??= { q: '', sort: o.defaultSort ?? null, def: o.defaultSort ?? null, page: 0, sig: null };
  const sig = o.sig ?? '';
  if (st.sig !== sig) { st.page = 0; st.sig = sig; }
  const pageSize = o.pageSize ?? 15;
  const wrap = h('div', { class: 'dt' });
  const bar = h('div', { class: 'toolbar' });
  const counter = h('span', { class: 'tb-count', role: 'status' });
  if (o.search) {
    bar.append(h('label', { class: 'search' }, icon('search'), h('input', {
      type: 'search', id: id + '-q', value: st.q, placeholder: o.searchPlaceholder ?? 'Search', 'aria-label': o.searchLabel ?? 'Search table', autocomplete: 'off',
      oninput: e => { st.q = e.target.value; st.page = 0; paint(); }
    })));
  }
  if (o.controls) bar.append(...o.controls);
  bar.append(counter);
  const scroll = h('div', { class: 'scroll' }), pager = h('div', { class: 'pager' });
  wrap.append(bar, scroll, pager);
  function paint() {
    const q = st.q.trim().toLowerCase();
    let rows = o.rows.filter(r => !q || o.search(r).includes(q));
    if (st.sort) {
      const col = o.columns.find(c => c.key === st.sort.key);
      const val = r => col?.sortValue ? col.sortValue(r) : r[st.sort.key];
      rows = [...rows].sort((a, b) => {
        const x = val(a), y = val(b);
        if (x == null && y == null) return 0;
        if (x == null) return 1;
        if (y == null) return -1;
        return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en', { numeric: true })) * st.sort.dir;
      });
    } else if (o.compare) rows = [...rows].sort(o.compare);
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    st.page = Math.min(st.page, pages - 1);
    const start = st.page * pageSize, view = rows.slice(start, start + pageSize);
    counter.textContent = rows.length === o.rows.length ? count(rows.length) + (rows.length === 1 ? ' row' : ' rows') : count(rows.length) + ' of ' + count(o.rows.length) + ' rows';
    if (!o.rows.length) { scroll.replaceChildren(o.empty ?? emptyState('No records match these filters', 'Try widening the month, region or district.')); scroll.className = ''; scroll.removeAttribute('role'); scroll.removeAttribute('aria-label'); scroll.removeAttribute('tabindex'); pager.hidden = true; return; }
    if (!rows.length) {
      scroll.className = ''; scroll.removeAttribute('role'); scroll.removeAttribute('aria-label'); scroll.removeAttribute('tabindex');
      scroll.replaceChildren(emptyState('No matches', 'Nothing matches “' + st.q.trim() + '”.', h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { st.q = ''; const i = $(id + '-q'); if (i) i.value = ''; paint(); } }, 'Clear search')));
      pager.hidden = true; return;
    }
    scroll.className = 'scroll';
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', (o.searchLabel ?? 'Data').replace(/^Search /, '') + ' table');
    scroll.replaceChildren(buildTable(o.columns, view, {
      stack: o.stack, sort: st.sort, exportRows: rows, equipment: id==='tracker-equipment',
      onSort: col => { st.sort = st.sort?.key === col.key ? { key: col.key, dir: -st.sort.dir } : { key: col.key, dir: col.num ? -1 : 1 }; paint(); }
    }));
    pager.hidden = rows.length <= pageSize;
    pager.replaceChildren(
      h('span', {}, 'Rows ' + count(start + 1) + '–' + count(start + view.length) + ' of ' + count(rows.length)),
      h('span', {}, 'Page ' + (st.page + 1) + ' of ' + pages),
      h('span', { class: 'btns' },
        h('button', { class: 'btn ghost sm', type: 'button', disabled: st.page === 0, onclick: () => { st.page--; paint(); } }, 'Previous'),
        h('button', { class: 'btn ghost sm', type: 'button', disabled: st.page >= pages - 1, onclick: () => { st.page++; paint(); } }, 'Next')));
  }
  paint();
  return wrap;
}

/* ---------- scope ---------- */
const selectedMonth = () => $('all-months').checked ? '' : $('month').value;
function refreshDistricts() {
  const region = $('region').value;
  options('district', distinct(data.districts.filter(r => !region || r.region === region).map(r => r.district)), 'All districts');
}
function setScope({ region, district } = {}) {
  if (region !== undefined) $('region').value = region;
  refreshDistricts();
  if (district !== undefined) $('district').value = district;
}
function ctx() {
  const month = selectedMonth(), region = $('region').value;
  refreshDistricts();
  const district = $('district').value;
  const inMonth = r => !month || monthKey(r.month) === month;
  const inScope = r => (!region || r.region === region) && (!district || districtKey(r.district) === district);
  const scoped = data.districts.filter(inScope);
  const keys = distinct(scoped.map(r => monthKey(r.month)).filter(Boolean));
  let pc, pp;
  if (month) { pc = month; pp = keys.filter(k => k < month).at(-1) ?? null; } else { pc = keys.at(-1) ?? null; pp = keys.at(-2) ?? null; }
  const byMonth = k => k ? aggregate(scoped.filter(r => monthKey(r.month) === k), ['region', 'district']) : [];
  return {
    month, region, district, inMonth, inScope, scoped, keys, pc, pp,
    cur: aggregate(scoped.filter(inMonth), ['region', 'district']),
    curP: byMonth(pc), prevP: byMonth(pp),
    compliance: data.compliance.filter(inScope), findings: data.findings.filter(inScope)
  };
}
const equipmentBase = (c, category = '') => data.equipment.filter(r =>
  (!c.region || r.region.toUpperCase() === c.region) && (!c.month || r.issue_date?.slice(0, 7) === c.month) && (!category || classOf(r) === category));

function periodText(cfg, c) {
  if (cfg.group === 'Audit') return cfg.noScope ? 'Applies to all periods' : 'November audit';
  if (c.month) return monthLabel(c.month);
  const ks = data.months;
  return 'All months' + (ks.length > 1 ? ' · ' + monthLabel(ks[0]) + ' – ' + monthLabel(ks.at(-1)) : ks.length ? ' · ' + monthLabel(ks[0]) : '');
}
function syncShell(c) {
  const view = currentView(), cfg = VIEWS[view];
  $('page-title').textContent = cfg.title;
  $('crumb-group').textContent = cfg.group;
  document.title = cfg.title + ' | stc COW PMR';
  $('lede').textContent = cfg.lede;
  $('scope').hidden = !!cfg.noScope;
  $('month-filter').hidden = !cfg.month;
  $('district-filter').hidden = !!cfg.noDistrict;
  $('month').disabled = $('all-months').checked;
  $('period').replaceChildren(icon('calendar'), periodText(cfg, c));
  document.querySelectorAll('#nav a').forEach(a => {
    if (a.dataset.view === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const clearable = (text, onclick, name) => h('button', { type: 'button', class: 'chip', onclick, 'aria-label': 'Clear ' + name + ' filter' }, text, icon('x'));
  const parts = [h('span', {}, 'Scope:')];
  if (cfg.month) parts.push(h('span', { class: 'chip' }, h('b', {}, c.month ? monthLabel(c.month) : 'All months')));
  else if (cfg.group === 'Audit') parts.push(h('span', { class: 'chip' }, h('b', {}, 'November audit')));
  parts.push(c.region ? clearable(label(c.region), () => { setScope({ region: '', district: '' }); render(); }, 'region') : h('span', { class: 'chip' }, 'All assigned regions'));
  if (!cfg.noDistrict) parts.push(c.district ? clearable(label(c.district), () => { setScope({ district: '' }); render(); }, 'district') : h('span', { class: 'chip' }, 'All districts'));
  $('scope-summary').replaceChildren(...parts);
}

/* ---------- pages ---------- */
const topBy = (rows, f, dir = -1) => [...rows].sort((a, b) => (f(a) - f(b)) * dir)[0];
const goDistrict = r => { setScope({ region: r.region, district: r.district }); location.hash = '#pmr-etl'; if (currentView() === 'etl') render(); };

function closureCard(c) {
  const value = h('span', { class: 'v' }, '…'), sub = h('span', { class: 's' }, 'Loading from the November export…');
  const fill = h('i', { style: 'width:0%' });
  const card = h('div', { class: 'card measure' }, h('span', { class: 'k' }, 'ETL request closure · November'), value, h('div', { class: 'meter', 'aria-hidden': 'true' }, fill), sub,
    h('p', { class: 'src' }, 'Closed requests ÷ distinct requests in the November ETL export.'));
  card.querySelector('.k').className = 'k kpi-k';
  if (c.month && c.month !== '2026-11') {
    value.textContent = '—'; sub.textContent = 'Measured on the November export. Select Nov 2026 or All months.';
    return card;
  }
  const active = session, key = JSON.stringify([c.region, c.district]);
  active.novemberClosure ??= new Map();
  if (!active.novemberClosure.has(key)) {
    const p = request('/rest/v1/rpc/pmr_november_request_closure', active.access_token, { p_region: c.region || null, p_district: c.district || null });
    active.novemberClosure.set(key, p);
    p.catch(() => active.novemberClosure.delete(key));
  }
  active.novemberClosure.get(key).then(([row]) => {
    if (session !== active) return;
    if (row?.exported) { value.textContent = pct(row.closed / row.exported); fill.style.width = row.closed / row.exported * 100 + '%'; sub.textContent = count(row.closed) + ' of ' + count(row.exported) + ' requests closed'; }
    else { value.textContent = 'No requests'; sub.textContent = 'No November requests in this scope.'; }
  }).catch(() => { if (session === active) { value.textContent = 'Unavailable'; sub.textContent = 'Could not load request closure. Try again shortly.'; } });
  return card;
}
function measureCard(name, pctValue, detail, source) {
  return h('div', { class: 'card measure' }, h('span', { class: 'k kpi-k' }, name), h('span', { class: 'v' }, pct(pctValue)),
    h('div', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: `width:${(pctValue ?? 0) * 100}%` })), h('span', { class: 's' }, detail), h('p', { class: 'src' }, source));
}
function changeList(c) {
  if (!c.pc || !c.pp) return null;
  const prev = new Map(c.prevP.map(r => [r.region + '|' + r.district, r]));
  const rows = c.curP.map(r => { const p = prev.get(r.region + '|' + r.district); if (!p) return null;
    const a = rate([r]), b = rate([p]); return { r, dRate: a != null && b != null ? a - b : null, dFail: r.fail - p.fail }; }).filter(Boolean);
  const item = (title, x, value, tone) => x && h('li', {}, h('button', { type: 'button', class: 'chg', onclick: () => goDistrict(x.r), 'aria-label': title + ': ' + label(x.r.district) + '. Open ETL Performance for this district.' },
    h('span', { class: 'chg-t' }, h('small', {}, title), h('b', {}, label(x.r.district)), h('small', {}, label(x.r.region))), h('span', { class: 'chg-v' }, value, tone)));
  const gain = topBy(rows.filter(x => x.dRate > 0), x => x.dRate), drop = topBy(rows.filter(x => x.dRate < 0), x => x.dRate, 1);
  const more = topBy(rows.filter(x => x.dFail > 0), x => x.dFail), less = topBy(rows.filter(x => x.dFail < 0), x => x.dFail, 1);
  const items = [
    gain && item('Largest pass-rate gain', gain, delta(gain.dRate)),
    drop && item('Largest pass-rate drop', drop, delta(drop.dRate)),
    more && item('Largest increase in failures', more, h('span', { class: 'delta down' }, '▲ +' + count(more.dFail) + ' FAIL')),
    less && item('Largest reduction in failures', less, h('span', { class: 'delta up' }, '▼ −' + count(Math.abs(less.dFail)) + ' FAIL'))
  ].filter(Boolean);
  return items.length ? h('ul', { class: 'changes' }, ...items) : null;
}

function pageOverview(c) {
  const pass = total(c.cur, 'pass'), fail = total(c.cur, 'fail'), rt = pass + fail ? pass / (pass + fail) : null;
  const dRate = c.pc && c.pp && rate(c.curP) != null && rate(c.prevP) != null ? rate(c.curP) - rate(c.prevP) : null;
  const eq = equipmentBase(c), today = todayRiyadh(), eqClosed = eq.filter(r => r.status === 'Closed').length;
  const planned = total(c.compliance, 'planned_wo');
  const notes = [];
  if (dRate != null) notes.push(`${monthLabel(c.pc)} pass rate was ${pct(rate(c.curP))} (${dRate >= 0 ? '+' : '−'}${Math.abs(dRate * 100).toFixed(1)} pp vs ${monthLabel(c.pp)}).`);
  const worst = topBy(c.cur, r => r.fail);
  if (worst?.fail > 0) notes.push(`${label(worst.district)} recorded the most failures in scope (${count(worst.fail)}).`);
  const backlog = topBy(c.compliance, r => Math.max(0, r.planned_wo - r.closed_wo));
  if (backlog && backlog.planned_wo - backlog.closed_wo > 0) notes.push(`${label(backlog.district)} has the largest November work-order backlog (${count(backlog.planned_wo - backlog.closed_wo)}).`);
  const monthRows = c.keys.map(k => ({ name: monthLabel(k), values: [rate(c.scoped.filter(r => monthKey(r.month) === k))], hint: k === c.month ? 'Selected' : '' }));
  const regions = distinct(c.scoped.map(r => r.region));
  const ms = monthSeries(c.keys);
  const changes = changeList(c);
  const monthly = chartCard('Monthly comparison', 'ETL pass rate and result volumes by reporting month.', { series: [{ name: 'Pass rate', color: COLORS.purple }], rows: monthRows, format: pct, max: 1 });
  const vol = chartCard('', null, { stacked: true, series: [{ name: 'PASS', color: COLORS.pass }, { name: 'FAIL', color: COLORS.fail }, { name: 'OFF-AIR', color: COLORS.off }, { name: 'Blank', color: COLORS.blank }, { name: 'Other', color: COLORS.other }],
    rows: c.keys.map(k => ({ name: monthLabel(k), values: ['pass', 'fail', 'off_air', 'blank', 'other'].map(f => total(c.scoped.filter(r => monthKey(r.month) === k), f)) })) });
  monthly.append(h('h3', { class: 'sub-h' }, 'Results by month'), ...[...vol.children].slice(1));
  return [
    h('div', { class: 'grid g-hero' },
      h('div', { class: 'card kpi xl accent' }, h('span', { class: 'k' }, 'ETL pass rate'), h('span', { class: 'v' }, pct(rt)),
        h('div', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: `width:${(rt ?? 0) * 100}%` })),
        h('span', { class: 's' }, delta(dRate), dRate != null ? ` · ${monthLabel(c.pc)} vs ${monthLabel(c.pp)}` : '')),
      h('div', { class: 'card kpi' }, h('span', { class: 'k' }, 'ETL failures'), h('span', { class: 'v', style: 'color:var(--bad)' }, count(fail)),
        h('span', { class: 's' }, count(pass) + ' PASS'), h('span', { class: 's' }, count(total(c.cur, 'off_air')) + ' OFF-AIR · ' + count(total(c.cur, 'blank')) + ' blank · ' + count(total(c.cur, 'other')) + ' other')),
      h('div', { class: 'card kpi' }, h('span', { class: 'k' }, 'Reporting period'), h('span', { class: 'v' }, c.month ? monthLabel(c.month) : 'All months'),
        h('span', { class: 's' }, c.pp ? 'Compared with ' + monthLabel(c.pp) : 'No earlier month to compare'), h('span', { class: 's' }, count(c.cur.length) + ' districts in scope'))),
    h('section', {}, h('div', { class: 'card-h' }, h('div', {}, h('h2', {}, 'Closure — three separate measures'))),
      h('div', { class: 'grid g3' }, closureCard(c),
        measureCard('Audit work-order closure · November', planned ? total(c.compliance, 'closed_wo') / planned : null, count(total(c.compliance, 'closed_wo')) + ' of ' + count(planned) + ' planned work orders closed', 'Audit work orders from the November compliance review.'),
        measureCard('Equipment resolution', eq.length ? eqClosed / eq.length : null, count(eqClosed) + ' of ' + count(eq.length) + ' findings closed · ' + count(eq.filter(r => overdue(r, today)).length) + ' overdue', 'Equipment findings by issue month and region.'))),
    h('div', { class: 'grid g2' },
      monthly,
      panel('Largest changes', c.pp ? 'Districts that moved most between ' + monthLabel(c.pp) + ' and ' + monthLabel(c.pc) + '.' : null,
        notes.length ? h('p', { style: 'margin-bottom:12px' }, notes.join(' ')) : null,
        changes ?? emptyState('No month-over-month change to show', 'Select a month with an earlier reporting month, or choose All months.'))),
    chartCard('Pass rate by region', 'Month-over-month ETL pass rate. Select a region to filter.', {
      series: ms, format: pct, max: 1, pickHint: 'Select a region to filter this workspace.',
      rows: regions.map(rg => ({ name: label(rg), region: rg, values: c.keys.map(k => rate(c.scoped.filter(r => r.region === rg && monthKey(r.month) === k))) })),
      onPick: r => { setScope({ region: r.region, district: '' }); render(); }
    })
  ];
}

function etlRows(c, keys) {
  const prev = new Map(aggregate(c.scoped.filter(r => monthKey(r.month) === c.pp), keys).map(r => [JSON.stringify(keys.map(k => r[k])), rate([r])]));
  const cur = new Map(aggregate(c.scoped.filter(r => monthKey(r.month) === c.pc), keys).map(r => [JSON.stringify(keys.map(k => r[k])), rate([r])]));
  return aggregate(c.scoped.filter(c.inMonth), keys).map(r => {
    const id = JSON.stringify(keys.map(k => r[k])), a = cur.get(id) ?? null, b = prev.get(id) ?? null;
    return { ...r, prevRate: b, curRate: a, change: a != null && b != null ? a - b : null };
  });
}
function etlColumns(c, withDistrict) {
  const fail = r => h('span', { class: r.fail > 0 ? 't-bad' : '' }, count(r.fail));
  return [
    ...(withDistrict
      ? [{ key: 'district', label: 'District', cls: 'strong', render: r => h('span', { class: 'two' }, label(r.district), h('small', {}, label(r.region))) }]
      : [{ key: 'region', label: 'Region', render: r => label(r.region), cls: 'strong' }]),
    { key: 'pass', label: 'PASS', num: true, render: r => count(r.pass) },
    { key: 'fail', label: 'FAIL', num: true, render: fail },
    { key: 'off_air', label: 'OFF-AIR', num: true, render: r => count(r.off_air) },
    { key: 'blank', label: 'Blank', num: true, render: r => count(r.blank) },
    { key: 'other', label: 'Other', num: true, render: r => count(r.other) },
    { key: 'pass_rate', label: 'Pass rate', num: true, render: r => h('b', {}, pct(r.pass_rate)) },
    { key: 'prevRate', label: c.pp ? monthLabel(c.pp) + ' rate' : 'Prior rate', num: true, render: r => pct(r.prevRate) },
    { key: 'curRate', label: c.pc ? monthLabel(c.pc) + ' rate' : 'Latest rate', num: true, render: r => pct(r.curRate) },
    { key: 'change', label: 'Change', num: true, render: r => delta(r.change) }
  ];
}
function pageETL(c) {
  const pass = total(c.cur, 'pass'), fail = total(c.cur, 'fail');
  const dRate = c.pp && rate(c.curP) != null && rate(c.prevP) != null ? rate(c.curP) - rate(c.prevP) : null;
  const sig = JSON.stringify([c.month, c.region, c.district]);
  const failRank = [...c.cur].filter(r => r.fail > 0).sort((a, b) => b.fail - a.fail || a.district.localeCompare(b.district)).slice(0, 8);
  const lowRank = [...c.cur].filter(r => r.pass_rate != null).sort((a, b) => a.pass_rate - b.pass_rate || b.fail - a.fail).slice(0, 8);
  const pick = r => { setScope({ region: r.region, district: r.district }); render(); };
  const volumes = c.keys.map(k => { const rows = c.scoped.filter(r => monthKey(r.month) === k); return { name: monthLabel(k), values: ['pass', 'fail', 'off_air', 'blank', 'other'].map(f => total(rows, f)) }; });
  return [
    h('div', { class: 'grid g4' }, kpi('PASS', count(pass), 'Tests passed', 'ok'), kpi('FAIL', count(fail), 'Tests failed', 'bad'),
      kpi('Pass rate', pct(pass + fail ? pass / (pass + fail) : null), h('span', {}, delta(dRate), dRate != null ? ' vs ' + monthLabel(c.pp) : '')),
      kpi('Other outcomes', count(total(c.cur, 'off_air') + total(c.cur, 'blank') + total(c.cur, 'other')), `${count(total(c.cur, 'off_air'))} OFF-AIR · ${count(total(c.cur, 'blank'))} blank · ${count(total(c.cur, 'other'))} other`)),
    h('div', { class: 'grid g2' },
      chartCard('Districts with the most failures', 'Top 8 by FAIL count in the selected scope.', { series: [{ name: 'FAIL', color: COLORS.fail }], rows: failRank.map(r => ({ ...r, name: label(r.district), hint: label(r.region), values: [r.fail] })), onPick: pick, pickHint: 'Select a district to filter the tables below.' }),
      chartCard('Districts with the lowest pass rates', 'Bottom 8 by PASS ÷ (PASS + FAIL).', { series: [{ name: 'Pass rate', color: COLORS.purple }], format: pct, max: 1, rows: lowRank.map(r => ({ ...r, name: label(r.district), hint: label(r.region) + ' · ' + count(r.fail) + ' FAIL', values: [r.pass_rate] })), onPick: pick, pickHint: 'Select a district to filter the tables below.' })),
    h('div', { class: 'grid g2' },
      chartCard('Results by month', 'All outcomes, stacked.', { stacked: true, series: [{ name: 'PASS', color: COLORS.pass }, { name: 'FAIL', color: COLORS.fail }, { name: 'OFF-AIR', color: COLORS.off }, { name: 'Blank', color: COLORS.blank }, { name: 'Other', color: COLORS.other }], rows: volumes }),
      chartCard('Pass rate by region', 'Month over month.', { series: monthSeries(c.keys), format: pct, max: 1, rows: distinct(c.scoped.map(r => r.region)).map(rg => ({ name: label(rg), values: c.keys.map(k => rate(c.scoped.filter(r => r.region === rg && monthKey(r.month) === k))) })) })),
    panel('ETL results by region', 'Pass rate = PASS ÷ (PASS + FAIL). OFF-AIR, blank and other results are counted separately.',
      dataTable('etl-region', { columns: etlColumns(c, false), rows: etlRows(c, ['region']), pageSize: 25, sig })),
    panel('ETL results by district', 'Sort any column to find the districts with the most failures or the lowest pass rates.',
      dataTable('etl-district', { columns: etlColumns(c, true), rows: etlRows(c, ['region', 'district']), pageSize: 15, sig, search: r => (label(r.district) + ' ' + label(r.region)).toLowerCase(), searchPlaceholder: 'Search district or region', searchLabel: 'Search districts', defaultSort: { key: 'fail', dir: -1 } }))
  ];
}

function pageSites(c) {
  const rows = aggregate(data.sites.filter(r => c.inMonth(r) && c.inScope(r)), ['region', 'district', 'site']).sort((a, b) => b.fail - a.fail || a.site.localeCompare(b.site));
  const withFail = rows.filter(r => r.fail > 0);
  const st = tstate.sites ??= { q: '', sort: null, def: null, page: 0, sig: null };
  const cols = [
    { key: 'site', label: 'Site', cls: 'strong' },
    { key: 'region', label: 'Region', render: r => label(r.region) },
    { key: 'district', label: 'District', render: r => label(r.district) },
    { key: 'pass', label: 'PASS', num: true, render: r => count(r.pass) },
    { key: 'fail', label: 'FAIL', num: true, render: r => h('span', { class: r.fail > 0 ? 't-bad' : '' }, count(r.fail)) },
    { key: 'off_air', label: 'OFF-AIR', num: true, render: r => count(r.off_air) },
    { key: 'blank', label: 'Blank', num: true, render: r => count(r.blank) },
    { key: 'other', label: 'Other', num: true, render: r => count(r.other) },
    { key: 'pass_rate', label: 'Pass rate', num: true, render: r => h('b', {}, pct(r.pass_rate)) },
    { key: 'go', label: 'Tests', sortable: false, cls: 'act', render: r => h('button', { type: 'button', class: 'btn ghost sm', 'aria-label': 'Open ETL register for site ' + r.site, onclick: () => { ui.regSite = r.site; ui.regResult = ''; location.hash = '#pmr-register'; } }, 'View tests') }
  ];
  return [
    h('div', { class: 'grid g3' }, kpi('Sites in scope', count(rows.length)), kpi('Sites with failures', count(withFail.length), rows.length ? pct(withFail.length / rows.length) + ' of sites' : null, 'bad'), kpi('Pass rate', pct(rate(rows)), 'PASS ÷ (PASS + FAIL)')),
    chartCard('Sites with the most ETL failures', 'Top 8 sites by FAIL count. Select a site to search for it below.', { series: [{ name: 'FAIL', color: COLORS.fail }], rows: withFail.slice(0, 8).map(r => ({ name: r.site, hint: label(r.district), values: [r.fail], site: r.site })), pickHint: 'Select a site to search for it in the table.',
      onPick: r => { st.q = r.site; st.page = 0; render(); $('sites-q')?.focus(); } }),
    panel('ETL results by site', 'Search by site ID. Each row summarises the selected month.',
      dataTable('sites', { columns: cols, rows, pageSize: 20, sig: JSON.stringify([c.month, c.region, c.district]), search: r => r.site.toLowerCase(), searchPlaceholder: 'Search site ID', searchLabel: 'Search site ID', stack: true }))
  ];
}

function pageRegister() {
  const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Test result' },
    ...[['', 'All results'], ['PASS', 'PASS'], ['FAIL', 'FAIL'], ['OFF_AIR', 'OFF-AIR'], ['BLANK', 'Blank']].map(([v, t]) =>
      h('label', {}, h('input', { type: 'radio', name: 'reg-result', value: v, checked: ui.regResult === v, onchange: () => { ui.regResult = v; void loadRegister(true); } }), h('span', {}, t))));
  const site = h('input', { id: 'register-site', type: 'search', value: ui.regSite, placeholder: 'Search site ID', 'aria-label': 'Site ID', autocomplete: 'off', oninput: e => { ui.regSite = e.target.value; },
    onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); void loadRegister(true); } } });
  return [panel('Individual ETL tests', 'Results are paged from the server, 50 rows at a time.',
    h('div', { class: 'toolbar' }, h('label', { class: 'search' }, icon('search'), site), seg, h('button', { class: 'btn', id: 'register-apply', type: 'button', onclick: () => void loadRegister(true) }, 'Apply')),
    h('p', { class: 'notice', id: 'register-notice', role: 'status' }),
    h('div', { id: 'register-table' }),
    h('div', { class: 'pager' }, h('span', { id: 'register-page' }), h('span', { class: 'btns' },
      h('button', { class: 'btn ghost sm', id: 'register-prev', type: 'button', onclick: () => { registerPage = Math.max(0, registerPage - 1); void loadRegister(); } }, 'Previous'),
      h('button', { class: 'btn ghost sm', id: 'register-next', type: 'button', onclick: () => { registerPage++; void loadRegister(); } }, 'Next'))))];
}
async function loadRegister(reset = false) {
  if (currentView() !== 'register' || !session) return;
  const filters = { p_month: selectedMonth() || null, p_region: $('region').value || null, p_district: $('district').value || null, p_site: ui.regSite.trim() || null, p_result: ui.regResult || null };
  const key = JSON.stringify(filters);
  if (reset || key !== registerKey) registerPage = 0;
  registerKey = key;
  const page = registerPage, token = session.access_token, id = ++registerSeq, ck = key + '|' + page;
  const notice = $('register-notice'), box = $('register-table'), prev = $('register-prev'), next = $('register-next');
  const paint = all => {
    const rows = all.slice(0, registerPageSize);
    const cols = [
      { key: 'site', label: 'Site', cls: 'strong' }, { key: 'result', label: 'Result', render: r => resultBadge(r.result) },
      { key: 'month', label: 'PMR month', render: r => monthLabel(r.month) },
      { key: 'district', label: 'District', render: r => h('span', { class: 'two' }, label(r.district), h('small', {}, label(r.region))) },
      { key: 'request_id', label: 'Request' }, { key: 'task_id', label: 'Task' }, { key: 'etl_id', label: 'ETL' }, { key: 'equipment', label: 'Equipment' },
      { key: 'service_request', label: 'Test / service request', cls: 'wide', render: r => h('span', { class: 'clamp', title: r.service_request ?? '' }, r.service_request ?? '—') },
      { key: 'task_status', label: 'Task status' }, { key: 'scheduled_at', label: 'Scheduled' }, { key: 'completed_at', label: 'Completed' }
    ];
    box.replaceChildren(rows.length ? h('div', { class: 'scroll tall', tabindex: '0', role: 'region', 'aria-label': 'ETL register results' }, buildTable(cols, rows, { stack: true })) : emptyState('No ETL tests match these filters', 'Try another result, site ID or month.', h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { ui.regSite = ''; ui.regResult = ''; render(); } }, 'Clear register filters')));
    $('register-page').textContent = rows.length ? 'Rows ' + count(page * registerPageSize + 1) + '–' + count(page * registerPageSize + rows.length) + ' · Page ' + (page + 1) : '0 results';
    notice.textContent = ''; notice.className = 'notice';
    prev.disabled = page === 0; next.disabled = all.length <= registerPageSize;
  };
  if (regCache.has(ck)) { paint(regCache.get(ck)); return; }
  notice.className = 'notice'; notice.textContent = 'Loading ETL tests…';
  box.replaceChildren(); prev.disabled = next.disabled = true;
  try {
    const all = await request('/rest/v1/rpc/pmr_etl_register', token, { ...filters, p_offset: page * registerPageSize });
    if (id !== registerSeq || currentView() !== 'register') return;
    regCache.set(ck, all); paint(all);
  } catch (error) {
    if (id !== registerSeq || currentView() !== 'register') return;
    notice.className = 'notice err'; notice.textContent = error.message + ' — adjust the filters or try again.';
    $('register-page').textContent = ''; prev.disabled = page === 0;
  }
}


const findingClasses = ['CAPEX', 'OPEX', 'Normal operation'];
const hexEtlCache = new Map();
const siteKey = value => String(value ?? '').trim().toUpperCase();
const relatedKey = (month, region, site, axis) => JSON.stringify([month, siteKey(region), siteKey(site), axis]);

function etlAxis(row) {
  const test = row.service_request ?? '';
  if (/\bSACP\b|\bsmoke alarm control panel\b/i.test(test)) return 'SACP';
  if (/\bCOW-FIRE PROTECTION\b|\bFACP\b/i.test(test)) return 'FACP';
  if (/\bCOW-GENERATOR\b/i.test(test)) return 'Gen';
  if (/\bCOW-(?:BACKUP BATTERY|RECTIFIERS? AND DC PLANT)\b/i.test(test)) return 'DC';
  if (/\bCOW-HVAC PANEL\b/i.test(test)) return 'HVAC';
  if (/\bCOW-AC SPLIT UNIT\b/i.test(test)) return 'AC';
  return equipmentAxes.find(axis => [axis, axisName[axis]].filter(Boolean).some(name =>
    siteKey(name) === siteKey(row.equipment)));
}

function summarizeHexAxis(axis, open, etls) {
  const findings = open.filter(row => dimensionsOf(row).includes(axis));
  const siteCount = rows => new Set(rows.map(row => siteKey(row.site_id)).filter(Boolean)).size;
  const related = rows => {
    if (!etls) return null;
    const keys = new Set(rows.map(row => relatedKey(monthKey(row.issue_date), row.region, row.site_id, axis)));
    return etls.filter(row => keys.has(relatedKey(row.month, row.region, row.site, axis)));
  };
  return {
    axis, sites: siteCount(findings), etls: related(findings),
    classes: findingClasses.map(classification => {
      const rows = findings.filter(row => classOf(row) === classification);
      return { classification, sites: siteCount(rows), etls: related(rows) };
    })
  };
}

async function readHexEtls(open, c, auth) {
  const keys = distinct(open.filter(row => dimensionsOf(row).some(axis => equipmentAxes.includes(axis)))
    .map(row => JSON.stringify([monthKey(row.issue_date), siteKey(row.region), siteKey(row.site_id)])));
  const loadSite = async key => {
    const [month, region, site] = JSON.parse(key);
    if (!month || !region || !site) return [];
    const filters = { p_month: month, p_region: region, p_district: c.district || null, p_site: site, p_result: 'FAIL' };
    const cacheKey = JSON.stringify(filters);
    if (!hexEtlCache.has(cacheKey)) {
      const pending = (async () => {
        const matched = [];
        for (let offset = 0; session === auth; offset += registerPageSize) {
          const page = await request('/rest/v1/rpc/pmr_etl_register', auth.access_token, { ...filters, p_offset: offset });
          matched.push(...page.slice(0, registerPageSize).filter(row => siteKey(row.site) === site && etlAxis(row)));
          if (page.length <= registerPageSize) break;
        }
        return matched;
      })();
      hexEtlCache.set(cacheKey, pending);
      pending.catch(() => { if (hexEtlCache.get(cacheKey) === pending) hexEtlCache.delete(cacheKey); });
    }
    return hexEtlCache.get(cacheKey);
  };
  const rows = [];
  for (let i = 0; i < keys.length && session === auth; i += 6) {
    for (const group of await Promise.all(keys.slice(i, i + 6).map(loadSite))) rows.push(...group);
  }
  return [...new Map(rows.map(row => [JSON.stringify([row.month, row.source_row]), row])).values()];
}

function hexBreakdown(open, c, selected, nodes) {
  const auth = session;
  const box = h('div', { class: 'page' });
  const shown = equipmentAxes.includes(selected) ? [selected] : equipmentAxes;
  const renderRows = etls => {
    const summaries = equipmentAxes.map(axis => summarizeHexAxis(axis, open, etls));
    summaries.forEach(({axis, sites, etls: linked}, i) => {
      nodes[i].children[2].textContent = count(sites) + (sites === 1 ? ' site' : ' sites');
      nodes[i].children[3].textContent = linked ? count(linked.length) + ' FAIL ETLs' : '';
      nodes[i].setAttribute('aria-label', [axisName[axis], nodes[i].children[1].textContent + ' open findings',
        nodes[i].children[2].textContent, nodes[i].children[3].textContent].filter(Boolean).join(', ') + '. Toggle equipment filter.');
    });
    const columns = [
      { key: 'equipment', label: 'Equipment' },
      { key: 'classification', label: 'Classification' },
      { key: 'sites', label: 'Sites' },
      { key: 'etls', label: 'Related FAIL ETLs', render: row => {
        if (!row.etls?.length) return row.etls ? '0' : '—';
        return h('details', {}, h('summary', {}, count(row.etls.length) + ' · View tests'),
          h('ul', {}, ...row.etls.map(test => h('li', {}, [
            test.site, monthLabel(test.month), test.etl_id ? 'ETL ' + test.etl_id : 'Source row ' + test.source_row,
            test.request_id ? 'WO ' + test.request_id : '', test.service_request
          ].filter(Boolean).join(' · ')))));
      } }
    ];
    box.replaceChildren(h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Equipment findings by classification' },
      buildTable(columns, summaries.filter(row => shown.includes(row.axis)).flatMap(row =>
        row.classes.map(item => ({...item, equipment: axisName[row.axis],
          classification: item.classification + (item.classification === 'CAPEX' ? ' · stc' : ' · ACES')}))))));
  };
  renderRows(null);
  const status = h('p', { class: 'notice', role: 'status' }, 'Loading related failed ETLs…');
  const load = async () => {
    status.textContent = 'Loading related failed ETLs…';
    try {
      const rows = await readHexEtls(open, c, auth);
      if (!box.isConnected || session !== auth) return;
      renderRows(rows);
      status.textContent = '';
    } catch {
      if (!box.isConnected || session !== auth) return;
      status.replaceChildren('Related ETL counts could not be loaded. ', h('button', {
        type: 'button', class: 'btn ghost sm', onclick: () => void load()
      }, 'Retry'));
    }
  };
  void load();
  return h('div', { class: 'page' }, status, box,
    h('small', {}, 'FAIL ETLs match open findings by PMR month, region, site and equipment. Classification comes from the finding. Sites and ETLs can appear in more than one classification.'));
}
function hexCard(open, c) {
  const counts = equipmentAxes.map(d => open.filter(r => dimensionsOf(r).includes(d)).length);
  const max = Math.max(1, ...counts), C0 = 200, R = 112, L = 168;
  const pt = (i, r) => { const a = i * Math.PI / 3 - Math.PI / 2; return [C0 + Math.cos(a) * r, C0 + Math.sin(a) * r]; };
  const poly = rs => rs.map((r, i) => pt(i, r).map(n => n.toFixed(1)).join(',')).join(' ');
  const svg = svgEl('svg', { viewBox: '0 0 400 400', 'aria-hidden': 'true', focusable: 'false' });
  for (const f of [1, .75, .5, .25]) svg.append(svgEl('polygon', { points: poly(equipmentAxes.map(() => R * f)), fill: f === 1 ? '#f8f5fc' : 'none', stroke: '#dccaee', 'stroke-width': 1.5 }));
  equipmentAxes.forEach((d, i) => { const [x, y] = pt(i, R); svg.append(svgEl('line', { x1: C0, y1: C0, x2: x, y2: y, stroke: ui.dim === d ? '#ff375e' : '#dccaee', 'stroke-width': ui.dim === d ? 3.5 : 1.5 })); });
  svg.append(svgEl('polygon', { points: poly(counts.map(n => R * n / max)), fill: 'rgba(79,0,140,.2)', stroke: '#4f008c', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
  counts.forEach((n, i) => { const [x, y] = pt(i, R * n / max), on = ui.dim === equipmentAxes[i]; svg.append(svgEl('circle', { cx: x, cy: y, r: on ? 7.5 : 5, fill: on ? '#ff375e' : '#4f008c', stroke: '#fff', 'stroke-width': 2 })); });
  const nodes = equipmentAxes.map((d, i) => {
    const [x, y] = pt(i, L), on = ui.dim === d;
    return h('button', { type: 'button', id: 'hex-' + d, class: 'hex-node' + (on ? ' on' : ''), style: `left:${x / 4}%;top:${y / 4}%`, 'aria-pressed': String(on),
      'aria-label': `${axisName[d]}: ${counts[i]} open findings. ${on ? 'Selected. Press to clear the filter.' : 'Press to filter the tracker.'}`,
      onclick: () => { ui.dim = on ? '' : d; tstate['tracker-equipment'] && (tstate['tracker-equipment'].page = 0); render(); } },
      h('span', { class: 'nm' }, axisName[d]), h('span', { class: 'n' }, count(counts[i])), h('span', { class: 'nm' }), h('span', { class: 'nm' }));
  });
  const mixed = open.filter(r => dimensionsOf(r).filter(d => equipmentAxes.includes(d)).length > 1).length;
  const none = open.filter(r => !dimensionsOf(r).some(d => equipmentAxes.includes(d))).length;
  const sum = counts.reduce((a, b) => a + b, 0);
  const card = panel('Open findings by equipment', 'Select an axis to filter the tracker below. Select it again to clear.',
    h('div', { class: 'hex' }, svg, ...nodes),
    h('div', { class: 'hex-foot' }, h('span', {}, 'Outer ring = ' + count(max) + ' open findings (highest axis)'),
      ui.dim ? h('button', { type: 'button', class: 'chip', onclick: () => { ui.dim = ''; render(); }, 'aria-label': 'Clear equipment filter' }, 'Filtering: ' + (axisName[ui.dim] ?? ui.dim), icon('x')) : null), hexBreakdown(open, c, ui.dim, nodes));
  return { card, explain: h('div', { class: 'explain' }, h('b', {}, 'How to read the counts. '), `One finding can involve several systems. A finding that names Generator and DC appears on both axes, so the six axis counts add up to ${count(sum)} while there are ${count(open.length)} open findings. ${count(mixed)} open ${mixed === 1 ? 'finding spans' : 'findings span'} multiple axes and ${count(none)} ${none === 1 ? 'has' : 'have'} no equipment axis (find those under “Other” or “NA” in the tracker).`) };
}
function trackerCard(c, view, base, today) {
  const category = view === 'capex' ? 'CAPEX' : view === 'opex' ? 'OPEX' : '';
  const rows = base.filter(r => (!ui.dim || dimensionsOf(r).includes(ui.dim)) && (!ui.status || r.status === ui.status) && (!ui.overdue || overdue(r, today)));
  const rerender = fn => e => { fn(e); render(); };
  const sel = (id, name, opts, value, fn) => h('label', { class: 'field' }, name, h('select', { class: 'input', id, onchange: rerender(fn) }, ...opts.map(([v, t]) => h('option', { value: v, selected: v === value }, t))));
  const controls = [
    sel('f-dim', 'Equipment', [['', 'All equipment'], ...equipmentAxes.map(d => [d, axisName[d]]), ['Other', 'Other'], ['NA', 'NA']], ui.dim, e => { ui.dim = e.target.value; }),
    sel('f-status', 'Resolution status', [['', 'All statuses'], ...resolutionStatuses.map(s => [s, s])], ui.status, e => { ui.status = e.target.value; }),
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'f-overdue', checked: ui.overdue, onchange: rerender(e => { ui.overdue = e.target.checked; }) }), 'Overdue only')
  ];
  const cols = [
    { key: 'site_id', label: 'Site', cls: 'strong', render: r => h('span', { class: 'two' }, r.site_id, h('small', {}, label(r.region))) },
    { key: 'issue_date', label: 'Issue date', render: r => h('span', {}, fmtDate(r.issue_date), rollover(r, today) ? h('span', {}, ' ', badge('Carried over', 'warn')) : null) },
    { key: 'equipment', label: 'Equipment', sortable: false, render: r => dimensionsOf(r).length ? h('span', { style: 'display:flex;flex-wrap:wrap;gap:4px' }, ...[...new Set(dimensionsOf(r))].map(d => badge(d, 'info', true))) : '—' },
    { key: 'description', label: 'Finding', cls: 'wide', render: r => h('span', { class: 'clamp', title: r.description ?? '' }, r.description ?? '—') },
    { key: 'accountable', label: 'Accountable', sortValue: accountable, render: r => h('span', { class: 'two' }, h('b', {}, accountable(r)),
      category ? null : classOf(r) === 'Normal operation' ? h('small', {}, 'Normal operation') : h('span', {}, badge(classOf(r), 'info', true))) },
    { key: 'status', label: 'Resolution', render: r => statusBadge(r.status) },
    { key: 'mitigation_date', label: 'Target date', sortValue: r => isCapex(r) ? null : r.mitigation_date, render: r => h('span', { style: 'display:grid;gap:4px;justify-items:start' }, isCapex(r) ? 'N/A' : fmtDate(targetDate(r)), overdue(r, today) ? badge('Overdue', 'bad') : null) },
    { key: 'action_plan', label: 'Action plan', cls: 'wide', sortable: false, render: r => h('span', { class: 'clamp', title: r.action_plan ?? '' }, r.action_plan || '—') },
    { key: 'fail_links', label: 'ETL links', sortable: false, render: r => h('button', { type: 'button', class: 'btn ghost sm',
      onclick: () => { costSite = r.site_id; costPage = 0; $('cost-site').value = costSite; void loadFailedCosts(); $('cost-site').focus(); }
    }, 'Find failed ETLs') },
    { key: 'id', label: 'Update', sortable: false, cls: 'act', render: r => h('button', { type: 'button', id: 'upd-' + r.id, class: 'btn sm', 'aria-label': 'Update finding ' + r.id + ' for ' + r.site_id, onclick: () => openEditor(r) }, 'Update') }
  ];
  const byOverdue = (a, b) => (overdue(b, today) ? 1 : 0) - (overdue(a, today) ? 1 : 0) || (b.issue_date ?? '').localeCompare(a.issue_date ?? '') || b.id - a.id;
  const byIssue = (a, b) => (b.issue_date ?? '').localeCompare(a.issue_date ?? '') || b.id - a.id;
  return panel(VIEWS[view].title + ' tracker', null,
    h('p', { class: 'notice', id: 'tracker-notice', role: 'status' }),
    dataTable('tracker-' + view, { columns: cols, rows, pageSize: trackerPageSize, stack: true, controls, sig: JSON.stringify([c.month, c.region, ui.dim, ui.status, ui.overdue]),
      search: r => [r.id, r.site_id, r.region, r.description, r.action_plan].join(' ').toLowerCase(), searchPlaceholder: 'Search site ID or issue', searchLabel: 'Search findings',
      compare: category ? byOverdue : byIssue,
      empty: emptyState('No findings match these filters', 'Clear the equipment, status or overdue filters, or widen the month and region.', h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { ui.dim = ui.status = ''; ui.overdue = false; render(); } }, 'Clear filters')) }));
}
let costPage = 0, costKey = '', costSequence = 0, costSite = '';
function pageFailedCosts() {
  return panel('Asset Management work orders for failed ETLs',
    null,
    h('div', { class: 'toolbar' },
      h('label', { class: 'search' }, icon('search'), h('input', {
        id: 'cost-site', type: 'search', value: costSite, placeholder: 'Search site ID', 'aria-label': 'Search failed ETLs by site',
        onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); applyCostSite(); } }
      })),
      h('button', { class: 'btn', type: 'button', onclick: applyCostSite }, 'Apply')),
    h('p', { id: 'cost-notice', class: 'notice', role: 'status' }),
    h('div', { id: 'cost-rows' }),
    h('div', { class: 'pager' }, h('span', { id: 'cost-page' }), h('span', { class: 'btns' },
      h('button', { id: 'cost-prev', class: 'btn ghost sm', type: 'button', disabled: true, onclick: () => { costPage = Math.max(0, costPage - 1); void loadFailedCosts(); } }, 'Previous'),
      h('button', { id: 'cost-next', class: 'btn ghost sm', type: 'button', disabled: true, onclick: () => { costPage++; void loadFailedCosts(); } }, 'Next'))));
}
function applyCostSite() {
  costSite = $('cost-site').value.trim();
  costPage = 0;
  void loadFailedCosts();
}
async function loadFailedCosts() {
  const view = currentView(), box = $('cost-rows');
  if (!box || !session) return;
  const filters = {
    p_month: selectedMonth() || null, p_region: $('region').value || null,
    p_district: view === 'equipment' ? null : $('district').value || null,
    p_site: costSite || null, p_expense: view === 'capex' ? 'CAPEX' : view === 'opex' ? 'OPEX' : null
  };
  const key = JSON.stringify(filters);
  if (key !== costKey) costPage = 0;
  costKey = key;
  const page = costPage, sequence = ++costSequence, auth = session;
  const notice = $('cost-notice'), prev = $('cost-prev'), next = $('cost-next');
  const current = () => sequence === costSequence && session === auth && $('cost-rows') === box;
  notice.textContent = 'Loading failed ETLs…';
  box.replaceChildren();
  prev.disabled = next.disabled = true;
  try {
    const rows = await request('/rest/v1/rpc/pmr_failed_etl_work_orders', auth.access_token, { ...filters, p_offset: page * 50 });
    if (!current()) return;
    const display = rows.slice(0, 50);
    const cols = [
      { key: 'site', label: 'Site' }, { key: 'region', label: 'Region', render: r => label(r.region) },
      { key: 'district', label: 'District', render: r => label(r.district) },
      { key: 'month', label: 'PMR month', render: r => monthLabel(r.month) },
      { key: 'request_id', label: 'PMR request' }, { key: 'etl_id', label: 'ETL' },
      { key: 'test', label: 'Failed test', cls: 'wide', render: r => h('span', { class: 'clamp', title: r.test }, r.test) },
      { key: 'equipment', label: 'Equipment', render: r => r.work_orders[0]?.element ?? r.equipment },
      { key: 'work_orders', label: 'Asset Management requests', cls: 'wide', render: r => h('div', { class: 'two' },
        ...r.work_orders.map(w => h('div', {}, badge(w.expense_type, 'info', true), ' #' + w.id + ' · ' +
          (w.expense_type === 'CAPEX' ? 'stc' : 'ACES') + ' · ' + (w.workflow_status || label(w.status_group))))) }
    ];
    box.replaceChildren(display.length ? h('div', { class: 'scroll tall', tabindex: '0', role: 'region', 'aria-label': 'Failed ETL and work order results' }, buildTable(cols, display, { stack: true }))
      : emptyState('No matching failed ETLs', 'Try another site, period or region.'));
    $('cost-page').textContent = display.length ? 'Rows ' + count(page * 50 + 1) + '–' + count(page * 50 + display.length) : '0 results';
    notice.textContent = '';
    next.disabled = rows.length <= 50;
  } catch (error) {
    if (!current()) return;
    notice.textContent = error.message;
    $('cost-page').textContent = '';
  }
  prev.disabled = page === 0;
}
function pageEquipment(c, view) {
  if (view !== 'equipment') return [pageFailedCosts()];
  const base = equipmentBase(c), today = todayRiyadh(), open = base.filter(r => r.status !== 'Closed');
  const od = open.filter(r => overdue(r, today)), carried = open.filter(r => rollover(r, today));
  const out = [];
    const { card, explain } = hexCard(open, c);
    out.push(h('div', { class: 'eq-grid' }, card, h('div', { class: 'page' },
      h('div', { class: 'grid g2' }, kpi('Equipment findings', count(base.length)), kpi('Open resolutions', count(open.length), null, ''), kpi('Overdue actions', count(od.length), 'Target date passed, not closed', 'bad'), kpi('Carried over', count(carried.length), 'Open from an earlier month')),
      explain,
      h('div', { class: 'hex-foot', style: 'justify-content:flex-start' }, h('a', { class: 'chip', href: '#pmr-capex' }, 'stc CAPEX · Failed ETLs'), h('a', { class: 'chip', href: '#pmr-opex' }, 'ACES OPEX · Failed ETLs')))));
  out.push(trackerCard(c, view, base, today), pageFailedCosts());
  return out;
}

/* ---- edit flow (same PATCH, same optimistic concurrency on updated_at) ---- */
function openEditor(row) {
  activeEdit = row;
  $('edit-finding').textContent = row.site_id + ' · ' + label(row.region) + ' · ' + (row.description ?? '');
  $('edit-meta').replaceChildren(badge(classOf(row), 'info', true), badge('Accountable: ' + accountable(row), '', true), statusBadge(row.status));
  $('edit-status').value = row.status;
  if ($('edit-date-field')) $('edit-date-field').hidden = isCapex(row);
  if ($('edit-date-na')) $('edit-date-na').hidden = !isCapex(row);
  $('edit-date').disabled = isCapex(row);
  $('edit-date').value = isCapex(row) ? '' : row.mitigation_date ?? '';
  $('edit-plan').value = row.action_plan ?? '';
  $('plan-req').hidden = row.status !== 'Closed';
  showEditError('');
  $('editor').showModal();
}
function showEditError(msg) { const e = $('edit-error'); e.textContent = msg; e.hidden = !msg; }
async function saveEquipment(event) {
  event.preventDefault();
  if (!activeEdit || !session || saving) return;
  const status = $('edit-status').value, action_plan = $('edit-plan').value.trim();
  if (status === 'Closed' && !action_plan) { showEditError('Enter the action taken before closing this finding.'); $('edit-plan').focus(); return; }
  const finding = activeEdit, auth = session, token = session.access_token;
  const filter = new URLSearchParams({ id: 'eq.' + finding.id, updated_at: 'eq.' + finding.updated_at, select: equipmentFields });
  saving = true; $('edit-save').disabled = $('edit-cancel').disabled = true; $('edit-save').textContent = 'Saving…';
  showEditError('');
  try {
    const rows = await request('/rest/v1/pmr_findings?' + filter, token, { status, action_plan, ...(!isCapex(finding) && { mitigation_date: $('edit-date').value || null }) }, 'PATCH');
    if (session !== auth) return;
    if (!rows.length) throw new Error('This finding changed or is no longer accessible. Sign in again to reload it.');
    data.equipment = data.equipment.map(r => r.id === finding.id ? rows[0] : r);
    $('editor').close();
    render();
    toast('Finding #' + finding.id + ' updated.');
    $('upd-' + finding.id)?.focus({ preventScroll: true });
  } catch (error) { if (session === auth) showEditError(error.message); }
  finally { saving = false; $('edit-save').disabled = $('edit-cancel').disabled = false; $('edit-save').textContent = 'Save update'; }
}

function pageCompliance(c) {
  const rows = c.compliance, planned = total(rows, 'planned_wo'), closed = total(rows, 'closed_wo');
  const pend = r => Math.max(0, r.planned_wo - r.closed_wo);
  const cols = [
    { key: 'district', label: 'District', cls: 'strong', render: r => h('span', { class: 'two' }, label(r.district), h('small', {}, label(r.region))) },
    { key: 'phase_1_audit', label: 'Phase 1 audit', num: true, render: r => pct(r.phase_1_audit) }, { key: 'phase_2_audit', label: 'Phase 2 audit', num: true, render: r => pct(r.phase_2_audit) },
    { key: 'change_pp', label: 'Change (pp)', num: true, render: r => count(r.change_pp) },
    { key: 'planned_wo', label: 'Planned WOs', num: true, render: r => count(r.planned_wo) }, { key: 'closed_wo', label: 'Closed WOs', num: true, render: r => count(r.closed_wo) },
    { key: 'wo_closure', label: 'WO closure', num: true, render: r => h('b', {}, pct(r.wo_closure)) },
    { key: 'verified_etls', label: 'Verified ETLs', num: true, render: r => count(r.verified_etls) },
    { key: 'verified_complete', label: 'Verified findings', num: true, render: r => pct(r.verified_complete) },
    { key: 'pending_validation', label: 'Pending validation', num: true, render: r => pct(r.pending_validation) }
  ];
  return [
    h('div', { class: 'grid g4' }, kpi('Audit WO closure', pct(planned ? closed / planned : null), count(closed) + ' of ' + count(planned) + ' work orders'), kpi('Planned work orders', count(planned)), kpi('Closed work orders', count(closed), null, 'ok'), kpi('Verified ETLs', count(total(rows, 'verified_etls')))),
    h('div', { class: 'grid g2' },
      chartCard('District audit scores', 'Phase 1 and Phase 2 audit results.', { series: [{ name: 'Phase 1', color: COLORS.lav }, { name: 'Phase 2', color: COLORS.purple }], format: pct, max: 1, rows: rows.map(r => ({ name: label(r.district), hint: label(r.region), values: [r.phase_1_audit, r.phase_2_audit] })) }),
      chartCard('November work orders by district', 'Closed and remaining, largest backlog first.', { stacked: true, series: [{ name: 'Closed', color: COLORS.pass }, { name: 'Remaining', color: COLORS.other }], rows: [...rows].sort((a, b) => pend(b) - pend(a)).map(r => ({ name: label(r.district), hint: label(r.region), values: [Number(r.closed_wo), pend(r)] })) })),
    panel('November compliance by district', null, dataTable('compliance', { columns: cols, rows, pageSize: 15, sig: JSON.stringify([c.region, c.district]), search: r => (label(r.district) + ' ' + label(r.region)).toLowerCase(), searchPlaceholder: 'Search district or region', searchLabel: 'Search districts' }))
  ];
}
function pageFindings(c) {
  const all = c.findings, verified = all.filter(r => r.counted_status === 'Verified closed').length, pending = all.filter(r => r.counted_status === 'Pending').length;
  const statuses = ['Verified closed', 'Pending'], tone = v => v === 'Verified closed' ? 'ok' : v === 'Pending' ? 'warn' : 'off';
  const rows = all.filter(r => !ui.findStatus || r.counted_status === ui.findStatus);
  const series = [{ name: 'Verified closed', color: COLORS.pass }, { name: 'Pending', color: COLORS.other }];
  const split = list => statuses.map(s => list.filter(r => r.counted_status === s).length);
  const cols = [
    { key: 'district', label: 'District', cls: 'strong', render: r => h('span', { class: 'two' }, label(r.district), h('small', {}, label(r.region))) }, { key: 'phase', label: 'Phase' },
    { key: 'counted_status', label: 'Validation', render: r => badge(r.counted_status ?? '—', tone(r.counted_status)) },
    { key: 'finding', label: 'Finding', cls: 'wide', render: r => h('span', { class: 'clamp', title: r.finding }, r.finding) },
    { key: 'corrective_action', label: 'Corrective action', cls: 'wide', render: r => h('span', { class: 'clamp', title: r.corrective_action ?? '' }, r.corrective_action ?? '—') },
    { key: 'owner_role', label: 'Owner' }, { key: 'target_date', label: 'Target date', render: r => r.target_date ? fmtDate(r.target_date) : '—' },
    { key: 'expected_evidence', label: 'Expected evidence', cls: 'wide', render: r => h('span', { class: 'clamp' }, r.expected_evidence ?? '—') },
    { key: 'district_update', label: 'District update', cls: 'wide', render: r => h('span', { class: 'clamp' }, r.district_update ?? '—') },
    { key: 'status', label: 'Status' }, { key: 'evidence', label: 'Evidence', cls: 'wide', render: r => h('span', { class: 'clamp' }, r.evidence ?? '—') }, { key: 'approval_reference', label: 'Approval reference' }
  ];
  const ctrl = h('label', { class: 'field' }, 'Validation status', h('select', { class: 'input', id: 'f-validation', onchange: e => { ui.findStatus = e.target.value; render(); } },
    ...[['', 'All statuses'], ...statuses.map(s => [s, s])].map(([v, t]) => h('option', { value: v, selected: v === ui.findStatus }, t))));
  return [
    h('div', { class: 'grid g4' }, kpi('Findings in scope', count(all.length)), kpi('Verified closed', count(verified), pct(all.length ? verified / all.length : null) + ' of findings', 'ok'), kpi('Pending validation', count(pending), null, ''), kpi('Verified rate', pct(all.length ? verified / all.length : null))),
    h('div', { class: 'grid g2' },
      chartCard('Findings validation by region', null, { stacked: true, series, rows: distinct(all.map(r => r.region)).map(rg => ({ name: label(rg), values: split(all.filter(r => r.region === rg)) })) }),
      chartCard('Findings validation by phase', null, { stacked: true, series, rows: distinct(all.map(r => r.phase)).map(p => ({ name: 'Phase ' + p, values: split(all.filter(r => r.phase === p)) })) })),
    panel('Findings and corrective actions', 'Corrective actions, owners, evidence and validation status.',
      dataTable('findings', { columns: cols, rows, pageSize: 10, stack: true, controls: [ctrl], sig: JSON.stringify([c.region, c.district, ui.findStatus]),
        search: r => [r.finding, r.corrective_action, r.owner_role, r.district_update, r.approval_reference].join(' ').toLowerCase(), searchPlaceholder: 'Search findings or actions', searchLabel: 'Search findings' }))
  ];
}
const excelTables=new WeakMap();
const percentFields=new Set(['pass_rate','prevRate','curRate','change','phase_1_audit','phase_2_audit','wo_closure','verified_complete','pending_validation']);
function equipmentSheet(rows) {
  return {
    name: 'Equipment Resolution',
    headers: ['Finding ID','Site ID','Region','Issue date','Equipment','Classification','Accountable','Status','Target date','Overdue','Finding','Action plan','Updated at'],
    widths: [14,14,16,16,24,18,18,18,16,14,55,55,25],
    rows: rows.map(r => [r.id,r.site_id,r.region,r.issue_date,dimensionsOf(r).join(', '),classOf(r),accountable(r),r.status,targetDate(r),
      overdue(r,todayRiyadh()) ? 'Overdue' : '',r.description,r.action_plan,r.updated_at])
  };
}

let pdfExportActive=false;
async function exportPdf() {
  if(!data||!session||$('app').hidden||pdfExportActive)return;
  const auth=session, view=currentView();
  pdfExportActive=true;
  try{
    const {openPmrPdf}=await import('./pmr-pdf-report.mjs?v=20261210');
    if(session!==auth||currentView()!==view)return;
    const c=ctx(),filters=[c.region?'Region: '+label(c.region):'All assigned regions'];
    if(!VIEWS[view].noDistrict&&c.district)filters.push('District: '+label(c.district));
    const reportView=$('view');
    if(!reportView)throw new Error('There are no loaded charts to export.');
    const result=await openPmrPdf({view:reportView,title:VIEWS[view].title,period:periodText(VIEWS[view],c),filters});
    if(result&&session===auth)toast('PDF downloaded.');
  }catch(error){if(session===auth)toast('PDF export failed: '+error.message);}
  finally{pdfExportActive=false;}
}
function currentExcelTables() {
  return [...$('view').querySelectorAll('table')].filter(table=>!table.closest('[hidden]')).flatMap(table=>{
    const source=excelTables.get(table);
    if(!source?.rows.length)return [];
    const rows=source.equipment?source.rows.filter(row=>row.status?.trim().toLowerCase()!=='closed' &&
      row.description?.trim() && dimensionsOf(row).some(name=>name.trim()&&name.trim().toUpperCase()!=='NA')):source.rows;
    if(!rows.length)return [];
    return [{...source,rows,name:table.closest('.card')?.querySelector('h2')?.textContent?.trim()||VIEWS[currentView()].title}];
  });
}
function updateExportMode() {
  const button=$('pmr-export-action');
  if(button)button.textContent=currentExcelTables().length?'Export Excel':'Export PDF';
}
function makeExcelSheet(source,i) {
  if(source.equipment)return equipmentSheet(source.rows);
  const columns=source.columns.filter(c=>c.cls!=='act'&&!['go','fail_links'].includes(c.key));
  const name=source.name.replace(/[\\/:*?\[\]]/g,' ').trim().slice(0,26)||'Results';
  return {name:(i+1)+' '+name,headers:columns.map(c=>c.label),
    widths:columns.map(c=>c.cls==='wide'?48:Math.max(15,c.label.length+2)),
    percentages:columns.flatMap((c,j)=>percentFields.has(c.key)?[j]:[]),
    rows:source.rows.map(row=>columns.map(c=>{
      const raw=row[c.key];
      if(c.key==='work_orders')return (raw??[]).map(w=>[w.expense_type,'#'+w.id,w.workflow_status||w.status_group].join(' ')).join(' | ');
      if(c.num)return raw==null||raw===''?null:Number.isFinite(Number(raw))?Number(raw):raw;
      if(c.key==='district'&&row.region&&!columns.some(col=>col.key==='region'))return label(raw)+' / '+label(row.region);
      const value=c.render?c.render(row):raw;
      return value instanceof Node?value.textContent:value;
    }))
  };
}
function equipmentIssueSummary(rows) {
  const today=todayRiyadh();
  const countBy=(source,key)=>[...new Set(source.map(key))].sort().map(value=>[value,source.filter(r=>key(r)===value).length]);
  const regions=[...new Set(rows.map(r=>r.region))].sort();
  const dueRows=rows.filter(r=>!isCapex(r));
  const byEquipment=rows.flatMap(r=>[...new Set(dimensionsOf(r))].filter(d=>d.trim()&&d.trim().toUpperCase()!=='NA'));
  return [
    {name:'Issues Summary',headers:['Measure','Value'],widths:[34,64],rows:[
      ['Unresolved findings',rows.length],['Sites with issues',new Set(rows.map(r=>r.site_id)).size],
      ['CAPEX · stc',rows.filter(isCapex).length],['OPEX · ACES',rows.filter(r=>classOf(r)==='OPEX').length],
      ['Normal Operation · ACES',rows.filter(r=>classOf(r)==='Normal operation').length],
      ['Overdue',dueRows.filter(r=>overdue(r,today)).length],['No target date',dueRows.filter(r=>!r.mitigation_date).length],
      ['Equipment chart', 'A finding can count under more than one equipment dimension.']
    ]},
    {name:'Issues by Region',headers:['Region','Findings','Overdue'],chart:'Unresolved and overdue issues by region',
      rows:regions.map(region=>{const items=rows.filter(r=>r.region===region);return [region,items.length,items.filter(r=>overdue(r,today)).length];})},
    {name:'Issues by Classification',headers:['Classification and accountable party','Findings'],widths:[38,15],chart:'Issues by classification and accountable party',
      rows:countBy(rows,r=>classOf(r)+' · '+accountable(r))},
    {name:'Issues by Status',headers:['Status','Findings'],chart:'Current resolution status',rows:countBy(rows,r=>r.status||'Unspecified')},
    {name:'Issues by Equipment',headers:['Equipment dimension','Findings'],chart:'Unresolved issues by equipment',rows:countBy(byEquipment,d=>axisName[d]||d)}
  ];
}
async function exportExcel(button,tables) {
  if(!data||!session)return;
  const auth=session, view=currentView(), c=ctx();
  button.disabled=true;
  try {
    const {saveWorkbook}=await import('./excel-export.mjs?v=20261210issues');
    if(session!==auth||currentView()!==view)return;
    const scope={name:'Export Scope',headers:['Field','Value'],widths:[25,65],rows:[
      ['Reporting period',periodText(VIEWS[view],c)],['Region',c.region||'All assigned regions'],
      ['District',VIEWS[view].noDistrict?'Not applicable':c.district?label(c.district):'All districts'],
      ['Export date (Riyadh)',todayRiyadh()],['Equipment findings','Unresolved issues matching active filters'],
      ['Server-paged tables','ETL Register and linked work orders export the loaded page']
    ]};
    const equipment=tables.find(t=>t.equipment);
    const summary=equipment?equipmentIssueSummary(equipment.rows):[];
    saveWorkbook('PMR_'+VIEWS[view].title.replace(/[^A-Za-z0-9]+/g,'_')+'_'+todayRiyadh(),[...summary,scope,...tables.map(makeExcelSheet)]);
    toast('Excel export downloaded.');
  }catch(error){toast('Excel export failed: '+error.message);}
  finally{button.disabled=false;}
}
$('pmr-export-action')?.addEventListener('click',event=>{
  const tables=currentExcelTables();
  if(tables.length)void exportExcel(event.currentTarget,tables);
  else void exportPdf();
});
// Rows can change after pagination, server requests, and text filters.
if($('pmr-export-action'))new MutationObserver(updateExportMode).observe($('view'),{childList:true,subtree:true});

/* ---------- render ---------- */
function render() {
  if (!data) return;
  const c = ctx(), view = currentView();
  syncShell(c);
  const active = document.activeElement, focusId = active && $('view').contains(active) ? active.id : '';
  const sel = focusId && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null;
  const pages = { overview: pageOverview, etl: pageETL, sites: pageSites, register: pageRegister, compliance: pageCompliance, findings: pageFindings };
  const nodes = equipmentViews.includes(view) ? pageEquipment(c, view) : pages[view](c);
  $('view').replaceChildren(...nodes);
  if (focusId) { const n = $(focusId); if (n) { n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) try { n.setSelectionRange(...sel); } catch { /* not a text input */ } } }
  if (view === 'register') void loadRegister();
  if (equipmentViews.includes(view)) void loadFailedCosts();
}

/* ---------- shell behaviour ---------- */
const mobile = () => matchMedia('(max-width: 900px)').matches;
function buildNav() {
  $('nav').replaceChildren(...['Performance', 'Resolution', 'Audit'].map(g => h('div', { role: 'group', 'aria-labelledby': 'ng-' + g },
    h('div', { class: 'nav-group', id: 'ng-' + g }, g),
    ...Object.entries(VIEWS).filter(([, v]) => v.group === g).map(([k, v]) => h('a', { href: '#pmr-' + k, 'data-view': k, 'aria-label': v.title, title: v.title }, icon(v.icon), h('span', { class: 't' }, v.title))))));
}
function applyNav() {
  const m = mobile(), open = document.body.classList.contains('nav-open'), collapsed = document.body.classList.contains('nav-collapsed');
  $('sidebar').inert = m && !open;
  $('scrim').hidden = !(m && open);
  const t = $('menu-toggle');
  t.setAttribute('aria-expanded', String(m ? open : !collapsed));
  t.setAttribute('aria-label', m ? (open ? 'Close navigation' : 'Open navigation') : (collapsed ? 'Expand navigation' : 'Collapse navigation'));
  t.replaceChildren(icon(m && open ? 'x' : 'menu'));
}
function closeAccount(restore) { $('account-menu').hidden = true; $('account-btn').setAttribute('aria-expanded', 'false'); if (restore) $('account-btn').focus(); }
$('menu-toggle').addEventListener('click', () => {
  if (mobile()) document.body.classList.toggle('nav-open');
  else { document.body.classList.toggle('nav-collapsed'); try { localStorage.setItem('pmr-nav', document.body.classList.contains('nav-collapsed') ? 'collapsed' : 'open'); } catch { /* storage unavailable */ } }
  applyNav();
});
$('scrim').addEventListener('click', () => { document.body.classList.remove('nav-open'); applyNav(); $('menu-toggle').focus(); });
addEventListener('resize', () => { if (data) applyNav(); });
$('account-btn').addEventListener('click', () => {
  const open = $('account-menu').hidden;
  $('account-menu').hidden = !open; $('account-btn').setAttribute('aria-expanded', String(open));
  if (open) $('logout').focus();
});
document.addEventListener('click', e => { if (!$('account-menu').hidden && !$('account').contains(e.target)) closeAccount(false); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('account-menu').hidden) { closeAccount(true); return; }
  if (document.body.classList.contains('nav-open')) { document.body.classList.remove('nav-open'); applyNav(); $('menu-toggle').focus(); }
});
$('filters-toggle').addEventListener('click', () => {
  const open = !$('scope').classList.contains('open');
  $('scope').classList.toggle('open', open); $('filters-toggle').setAttribute('aria-expanded', String(open));
});
$('pw-toggle').addEventListener('click', () => {
  const show = $('password').type === 'password';
  $('password').type = show ? 'text' : 'password';
  $('pw-toggle').textContent = show ? 'Hide' : 'Show'; $('pw-toggle').setAttribute('aria-pressed', String(show));
});
for (const id of ['month', 'all-months', 'region', 'district']) $(id).addEventListener('change', () => {
  if (id === 'month' && !/^\d{4}-(0[1-9]|1[0-2])$/.test($('month').value)) $('all-months').checked = true;
  if (id === 'all-months' && !$('all-months').checked && !$('month').value) $('month').value = $('month').max;
  if (id === 'region') setScope({ district: '' });
  render();
});
$('reset-filters').addEventListener('click', () => {
  const etl = distinct(data.districts.map(r => monthKey(r.month)).filter(Boolean));
  $('month').value = etl.at(-1) ?? $('month').max; $('all-months').checked = !$('month').value;
  setScope({ region: '', district: '' });
  Object.assign(ui, { dim: '', status: '', overdue: false, findStatus: '', regSite: '', regResult: '' });
  for (const k of Object.keys(tstate)) { tstate[k].q = ''; tstate[k].sort = tstate[k].def ?? null; tstate[k].page = 0; }
  registerKey = ''; costSite = ''; costKey = ''; costPage = 0;
  render();
  announce('Filters reset');
});
addEventListener('hashchange', () => {
  if (!data) return;
  if (location.hash === '#view') return;
  if (mobile()) { document.body.classList.remove('nav-open'); applyNav(); $('scope').classList.remove('open'); $('filters-toggle').setAttribute('aria-expanded', 'false'); }
  render();
  scrollTo(0, 0);
  $('page-title').focus({ preventScroll: true });
});
$('equipment-form').addEventListener('submit', saveEquipment);
$('edit-cancel').addEventListener('click', () => $('editor').close());
$('edit-status').addEventListener('change', () => { $('plan-req').hidden = $('edit-status').value !== 'Closed'; });
$('editor').addEventListener('cancel', e => { if (saving) e.preventDefault(); });
$('editor').addEventListener('click', e => { if (e.target === $('editor') && !saving) $('editor').close(); });

/* ---------- sign in / out ---------- */
function authError(msg) { const e = $('auth-error'); e.textContent = msg; e.hidden = !msg; }
function authBusy(on, text) {
  $('signin-btn').disabled = on; $('signin-btn').setAttribute('aria-busy', String(on));
  $('signin-label').textContent = on ? 'Please wait…' : 'Sign in';
  $('auth-progress').hidden = !on; if (text) $('auth-progress-text').textContent = text;
  for (const el of $('signIn').querySelectorAll('input')) el.readOnly = on;
}
const friendlyError = err => /invalid login|invalid_credentials/i.test(err.message) ? 'The email or password is incorrect. Check them and try again.'
  : /failed to fetch|networkerror|load failed/i.test(err.message) ? 'Could not reach the service. Check your connection and try again.'
  : /email not confirmed/i.test(err.message) ? 'This account’s email has not been confirmed yet.' : err.message;
let sharedDatabase;
async function openSharedPmr(){
  $('signIn').addEventListener('submit',event=>event.preventDefault());
  $('signIn').querySelectorAll('label,button').forEach(el=>{el.hidden=true;});
  authBusy(true,'Checking your performance session…');
  try {
    const {PerformanceDatabase}=await import('/dist/database.mjs?v=20261209ticketstatus');
    sharedDatabase=new PerformanceDatabase(API,KEY);
    if(!sharedDatabase.session){location.replace('/');return;}
    await sharedDatabase.getUser();
    session=sharedDatabase.session;
    $('auth-progress-text').textContent = 'Loading your regions and reports…';
    const tables = { districts: 'district_performance?order=month,region,district', compliance: 'compliance?order=region,district', findings: 'tracker?order=region,district,phase,finding' };
    const token = session.access_token;
    const [reports, sites, equipment, members] = await Promise.all([
      Promise.all(Object.entries(tables).map(async ([name, table]) => [name, await request('/rest/v1/pmr_etl_' + table, token)])),
      readSites(token), readEquipment(token), request('/rest/v1/pmr_region_members?select=region', token)
    ]);
    if (!members.length) throw new Error('No PMR regions are assigned to this account. Ask your regional PMR administrator for access.');
    data = { ...Object.fromEntries(reports), sites, equipment };
    const etlMonths = distinct(data.districts.map(r => monthKey(r.month)).filter(Boolean));
    data.months = distinct([...etlMonths, ...equipment.map(r => r.issue_date?.slice(0, 7)).filter(Boolean)]);
    $('month').min = data.months[0] ?? ''; $('month').max = data.months.at(-1) ?? '';
    $('month').value = etlMonths.at(-1) ?? data.months.at(-1) ?? '';
    $('all-months').checked = !$('month').value;
    options('region', distinct(members.map(r => r.region.toUpperCase())), 'All assigned regions');
    options('edit-status', resolutionStatuses);
    const email = session.user?.email ?? '';
    $('account-email').textContent = email;
    $('account-name').textContent = email;
    $('account-btn').setAttribute('aria-label', 'Account menu for ' + email);
    $('avatar').textContent = (email.trim()[0] ?? '?').toUpperCase();
    $('account-regions').replaceChildren(...distinct(members.map(r => r.region.toUpperCase())).map(r => badge(label(r), '', true)));
    buildNav();
    try { if (localStorage.getItem('pmr-nav') === 'collapsed') document.body.classList.add('nav-collapsed'); } catch { /* storage unavailable */ }
    applyNav(); render();
    document.body.classList.remove('is-auth');
    $('auth').hidden = true; $('app').hidden = false;
    $('page-title').focus({ preventScroll: true });
  } catch(error) {
    session=null;data=null;
    authError(friendlyError(error));
  } finally {authBusy(false);}
}
void openSharedPmr();
$('logout').addEventListener('click', async () => {
  const token = session?.access_token;
  session = null; hexEtlCache.clear(); data = null; activeEdit = null; tstate = {}; regCache = new Map(); registerSeq++; registerKey = ''; registerPage = 0;
  costSequence++; costSite = ''; costKey = ''; costPage = 0;
  Object.assign(ui, { dim: '', status: '', overdue: false, findStatus: '', regSite: '', regResult: '' });
  if ($('editor').open) $('editor').close();
  closeAccount(false);
  $('account-btn').setAttribute('aria-label', 'Account');
  $('account-name').textContent = 'Account';
  $('avatar').textContent = '?';
  $('view').replaceChildren(); $('scope-summary').replaceChildren(); $('account-email').textContent = ''; $('account-regions').replaceChildren();
  for (const id of ['month', 'region', 'district']) $(id).replaceChildren();
  $('month').value = ''; $('all-months').checked = false;
  document.body.classList.remove('nav-open', 'nav-collapsed'); document.body.classList.add('is-auth');
  $('app').hidden = true; $('auth').hidden = false; authError('');
  $('password').type = 'password';
  $('pw-toggle').textContent = 'Show'; $('pw-toggle').setAttribute('aria-pressed', 'false');
  $('toast').hidden = true; clearTimeout(toastTimer);
  $('signIn').elements.email.focus();
  try { if(sharedDatabase)await sharedDatabase.logout();
    else if(token)await request('/auth/v1/logout?scope=local',token,{});
  } catch { /* local session already cleared */ }
  finally {location.replace('/');}
});
