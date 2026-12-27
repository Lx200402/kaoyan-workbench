/* ============ 应用入口：路由、导航外壳、Service Worker ============ */
import { icon, todayStr } from './utils.js';
import { getState } from './store.js';
import * as Home from './views/home.js';
import * as Plan from './views/plan.js';
import * as Wrong from './views/wrong.js';
import * as Knowledge from './views/knowledge.js';
import * as Flex from './views/flex.js';
import * as Settings from './views/settings.js';

const ROUTES = {
  home: { label: '首页', icon: 'home', render: Home.render },
  plan: { label: '计划', icon: 'plan', render: Plan.render },
  wrong: { label: '错题本', icon: 'book', render: Wrong.render },
  knowledge: { label: '知识点', icon: 'knowledge', render: Knowledge.render },
  flex: { label: '节奏', icon: 'flex', render: Flex.render },
  settings: { label: '设置', icon: 'settings', render: Settings.render, hidden: true }
};
const NAV = ['home', 'plan', 'wrong', 'knowledge', 'flex'];

function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '').split('?')[0];
  return ROUTES[raw] ? raw : 'home';
}

let current = parseRoute();

function dueWrongCount() {
  const s = getState();
  const today = todayStr();
  return s.wrongs.filter((w) => w.nextReview && w.nextReview <= today).length;
}

function renderNav() {
  const due = dueWrongCount();
  const sidebar = document.getElementById('sidebar');
  const tabbar = document.getElementById('tabbar');

  sidebar.innerHTML = `
    <div class="brand">
      <div class="brand-logo">研</div>
      <div>
        <div class="brand-name">考研工作台</div>
        <div class="brand-sub">机械考研 · 本地优先</div>
      </div>
    </div>
    <div class="side-nav">
      ${NAV.map((k) => `<button class="nav-item ${k === current ? 'active' : ''}" type="button" data-route="${k}">${icon(ROUTES[k].icon)}<span>${ROUTES[k].label}</span></button>`).join('')}
    </div>
    <div class="side-foot"><b>数据只存在本机</b><br>定期在设置里导出备份，换手机/平板时导入即可。</div>`;

  tabbar.innerHTML = NAV.map((k) => `<button class="tab-item ${k === current ? 'active' : ''}" type="button" data-route="${k}">
    ${icon(ROUTES[k].icon)}<span>${ROUTES[k].label}</span>
    ${k === 'wrong' && due ? `<span class="tab-dot">${due > 99 ? '99+' : due}</span>` : ''}
  </button>`).join('');

  document.querySelectorAll('[data-route]').forEach((el) => {
    el.addEventListener('click', () => {
      const r = el.dataset.route;
      if (current === r) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      location.hash = '#/' + r;
    });
  });
}

function render(scrollTop = false) {
  const view = document.getElementById('view');
  const mod = ROUTES[current];
  renderNav();
  document.title = `${mod.label} · 考研工作台`;
  view.dataset.route = current;
  view.innerHTML = '';
  try {
    const ret = mod.render(view);
    if (ret && typeof ret.catch === 'function') {
      ret.catch((err) => showError(view, err));
    }
  } catch (err) {
    showError(view, err);
  }
  if (scrollTop) window.scrollTo(0, 0);
}

function showError(view, err) {
  console.error(err);
  view.innerHTML = `<div class="card"><div class="empty">
    <div class="empty-icon">${icon('alert')}</div>
    <div class="empty-title">页面渲染出错</div>
    <div class="empty-desc">${String((err && err.message) || err)}</div>
  </div></div>`;
}

window.addEventListener('hashchange', () => {
  current = parseRoute();
  render(true);
});

document.addEventListener('kyb:refresh', () => render(false));

render(true);

// PWA：仅在 https 或 localhost 下注册 Service Worker
if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service Worker 注册失败', err));
  });
}
