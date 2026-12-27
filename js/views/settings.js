/* ============ 设置：目标、壁纸、科目、灵活学习阈值、数据备份 ============ */
import {
  getState, save, resetAll, allSubjects, buildBackupPayload, restoreBackupPayload, loadDemoData
} from '../store.js';
import {
  icon, esc, todayStr, isValidDateStr, clamp, WALLPAPERS, pageHead,
  confirmDialog, toast, refresh, compressImage, downloadFile
} from '../utils.js';
import { putImage, getImage, deleteImage, getAllImages, clearImages } from '../db.js';

function usedCount(subject) {
  const s = getState();
  return s.tasks.filter((t) => t.subject === subject).length
    + s.wrongs.filter((w) => w.subject === subject).length
    + s.knowledge.filter((k) => k.subject === subject).length;
}

export function render(root) {
  const s = getState();
  const p = s.profile;
  const isCustomWp = p.wallpaper.type === 'custom';
  const canOffline = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);

  root.innerHTML = `
    ${pageHead({
      title: '设置',
      sub: '目标、壁纸、科目、灵活学习阈值与数据备份',
      actions: `<a class="icon-btn" href="#/home" aria-label="返回首页" title="返回首页">${icon('home')}</a>`,
      showSettings: false
    })}

    <div class="stack">
      <section class="card">
        <div class="card-title"><h2>${icon('target')}目标设置</h2></div>
        <div class="field-row">
          <div class="field"><label>报考院校</label><input type="text" id="pf-school" value="${esc(p.school)}" maxlength="30" placeholder="如：哈尔滨工业大学"></div>
          <div class="field"><label>报考专业</label><input type="text" id="pf-major" value="${esc(p.major)}" maxlength="30" placeholder="如：机械工程"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>考试日期</label><input type="date" id="pf-exam" value="${esc(p.examDate)}"></div>
          <div class="field"><label>备考开始日期</label><input type="date" id="pf-start" value="${esc(p.startDate)}"></div>
        </div>
        <div class="field"><label>每日目标学习时长（分钟）</label><input type="number" id="pf-goal" min="30" max="1440" step="10" value="${Number(p.dailyGoalMinutes) || 360}"></div>
        <button class="btn block" type="button" id="pf-save">保存目标设置</button>
      </section>

      <section class="card">
        <div class="card-title"><h2>${icon('palette')}首页壁纸</h2></div>
        <div class="wallpaper-grid" id="wp-grid">
          ${WALLPAPERS.map((w) => `<button type="button" class="wp-item ${!isCustomWp && p.wallpaper.id === w.id ? 'active' : ''}" data-wp="${w.id}" style="background-image:${w.css}" aria-label="${w.name}"><span>${w.name}</span></button>`).join('')}
          ${isCustomWp
            ? `<button type="button" class="wp-item active" id="wp-custom-tile" aria-label="自定义壁纸"><img id="wp-custom-img" alt="自定义壁纸" src=""><span>自定义</span></button>`
            : `<button type="button" class="wp-item custom-add" id="wp-custom-tile" aria-label="上传自定义壁纸"><div style="display:flex;flex-direction:column;align-items:center;gap:4px">${icon('image')}<span style="position:static;text-shadow:none;font-size:12px;font-weight:500;color:var(--muted)">上传自定义壁纸</span></div></button>`}
        </div>
        <input type="file" id="wp-file" accept="image/*" style="display:none">
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button class="btn ghost sm" type="button" id="wp-upload-btn">${icon('image')}上传自定义壁纸</button>
          ${isCustomWp ? `<button class="btn danger-soft sm" type="button" id="wp-remove-btn">移除自定义壁纸</button>` : ''}
        </div>
        <div class="empty-inline" style="margin-top:8px">自定义壁纸会压缩后保存在本机，并随备份一起导出。</div>
      </section>

      <section class="card">
        <div class="card-title"><h2>${icon('book')}科目管理</h2></div>
        <div class="subject-list" id="subject-list">
          ${p.subjects.map((x) => `<div class="subject-row" data-subject="${esc(x)}">
            <span class="grow">${esc(x)}</span>
            <span class="k-date">${usedCount(x)} 条记录</span>
            <button class="icon-btn sm plain danger" type="button" data-act="del-subject" aria-label="删除科目" ${p.subjects.length <= 1 ? 'disabled' : ''} ${p.subjects.length <= 1 ? 'style="opacity:.35"' : ''}>${icon('trash')}</button>
          </div>`).join('')}
        </div>
        <div class="add-inline">
          <input type="text" id="new-subject" placeholder="新增科目，如：材料力学" maxlength="12">
          <button class="btn sm" type="button" id="add-subject-btn">添加</button>
        </div>
        <div class="empty-inline" style="margin-top:8px">删除科目不会删除已有记录；已有记录里的科目名仍会保留在下拉选项中。</div>
      </section>

      <section class="card">
        <div class="card-title"><h2>${icon('sparkles')}灵活学习阈值</h2></div>
        <div class="field-row">
          <div class="field">
            <label>高强度评分阈值</label>
            <select id="flex-high">
              ${[3, 4, 5].map((n) => `<option value="${n}" ${Number(p.flex.highScore) === n ? 'selected' : ''}>${n} 分及以上${n === 5 ? '（仅爆肝）' : n === 4 ? '（推荐）' : ''}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>连续触发天数</label>
            <select id="flex-days">
              ${[2, 3, 4, 5].map((n) => `<option value="${n}" ${Number(p.flex.triggerDays) === n ? 'selected' : ''}>连续 ${n} 天</option>`).join('')}
            </select>
          </div>
        </div>
        <button class="btn block" type="button" id="flex-save">保存阈值设置</button>
        <div class="empty-inline" style="margin-top:10px">在「节奏」页记录每日时长与强度；连续达到阈值天数后，首页会提示切换「归纳复习日」：目标时长降为平时的 60%，并把逾期/今日未完成任务顺延 1–3 天。</div>
      </section>

      <section class="card">
        <div class="card-title"><h2>${icon('download')}数据备份</h2></div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-name">导出备份</div>
            <div class="setting-desc">把任务、错题、知识点、打卡记录和图片打包成一个 JSON 文件；换手机/平板时导入即可。</div>
          </div>
          <button class="btn sm soft" type="button" id="backup-export">${icon('download')}导出</button>
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-name">导入备份</div>
            <div class="setting-desc">选择之前导出的备份文件；导入会覆盖当前全部数据。</div>
          </div>
          <button class="btn sm ghost" type="button" id="backup-import">${icon('upload')}导入</button>
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-name">载入示例数据</div>
            <div class="setting-desc">用一套机械考研示例任务、错题、知识点和连续高强度记录快速体验全部功能（覆盖当前记录，保留目标与壁纸）。</div>
          </div>
          <button class="btn sm ghost" type="button" id="demo-btn">${icon('sparkles')}载入</button>
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-name">清空全部数据</div>
            <div class="setting-desc">删除所有任务、错题、知识点、打卡记录、图片并恢复默认设置，不可恢复。</div>
          </div>
          <button class="btn sm danger-soft" type="button" id="reset-btn">清空</button>
        </div>
        <input type="file" id="backup-file" accept=".json,application/json" style="display:none">
      </section>

      <section class="card">
        <div class="card-title">
          <h2>${icon('school')}安装到手机 / 平板</h2>
          ${canOffline ? '<span class="badge green">当前环境支持离线缓存</span>' : '<span class="badge gray">当前环境不支持离线缓存</span>'}
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-name">iPhone / iPad（Safari）</div>
            <div class="setting-desc">点击分享按钮 → 「添加到主屏幕」，之后从桌面图标打开即全屏运行，体验接近原生 App。</div>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-name">Android（Chrome / Edge）</div>
            <div class="setting-desc">浏览器右上角菜单 → 「安装应用」或「添加到主屏幕」。</div>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-name">关于离线</div>
            <div class="setting-desc">部署到 HTTPS 地址（GitHub Pages / Vercel 等）或 localhost 时，Service Worker 会自动缓存页面以便离线打开；用局域网 http 地址访问时可正常使用但无法离线。</div>
          </div>
        </div>
        <div class="empty-inline" style="margin-top:8px">数据保存在当前设备的浏览器里，不联网、不上传；不同设备之间请用「导出备份 / 导入备份」迁移。</div>
      </section>
    </div>`;

  /* ---------- 目标设置 ---------- */
  root.querySelector('#pf-save').addEventListener('click', () => {
    const school = root.querySelector('#pf-school').value.trim() || '目标院校';
    const major = root.querySelector('#pf-major').value.trim() || '机械工程';
    const exam = root.querySelector('#pf-exam').value;
    const start = root.querySelector('#pf-start').value;
    const goal = clamp(Number(root.querySelector('#pf-goal').value) || 360, 30, 1440);
    if (!isValidDateStr(exam) || !isValidDateStr(start)) { toast('请填写有效的日期', 'error'); return; }
    if (start >= exam) { toast('备考开始日期需要早于考试日期', 'error'); return; }
    const st = getState();
    Object.assign(st.profile, { school, major, examDate: exam, startDate: start, dailyGoalMinutes: goal });
    save();
    toast('目标设置已保存', 'success');
    refresh();
  });

  /* ---------- 壁纸 ---------- */
  const wpFile = root.querySelector('#wp-file');
  root.querySelectorAll('#wp-grid [data-wp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.wp;
      const st = getState();
      st.profile.wallpaper = { type: 'preset', id };
      save();
      const w = WALLPAPERS.find((x) => x.id === id);
      toast(`已切换壁纸：${w ? w.name : id}`, 'success');
      refresh();
    });
  });
  const triggerWpUpload = () => wpFile.click();
  root.querySelector('#wp-upload-btn').addEventListener('click', triggerWpUpload);
  root.querySelector('#wp-custom-tile').addEventListener('click', () => {
    if (!isCustomWp) triggerWpUpload();
  });
  wpFile.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const dataUrl = await compressImage(file, 1600, 0.82);
      const ok = await putImage('wallpaper', dataUrl);
      if (!ok) { toast('壁纸保存失败', 'error'); return; }
      const st = getState();
      st.profile.wallpaper = { type: 'custom' };
      save();
      toast('自定义壁纸已设置', 'success');
      refresh();
    } catch (err) {
      toast(err.message || '图片处理失败', 'error');
    }
    e.target.value = '';
  });
  const removeWpBtn = root.querySelector('#wp-remove-btn');
  if (removeWpBtn) {
    removeWpBtn.addEventListener('click', async () => {
      await deleteImage('wallpaper');
      const st = getState();
      st.profile.wallpaper = { type: 'preset', id: 'dawn' };
      save();
      toast('已移除自定义壁纸');
      refresh();
    });
  }
  if (isCustomWp) {
    getImage('wallpaper').then((src) => {
      const img = root.querySelector('#wp-custom-img');
      if (img && src) img.src = src;
    });
  }

  /* ---------- 科目管理 ---------- */
  root.querySelector('#add-subject-btn').addEventListener('click', () => {
    const input = root.querySelector('#new-subject');
    const name = input.value.trim();
    if (!name) { toast('请输入科目名称', 'error'); return; }
    const st = getState();
    if (st.profile.subjects.includes(name)) { toast('该科目已存在', 'warn'); return; }
    if (st.profile.subjects.length >= 12) { toast('科目最多 12 个', 'warn'); return; }
    st.profile.subjects.push(name);
    save();
    toast(`已添加科目：${name}`, 'success');
    refresh();
  });
  root.querySelector('#new-subject').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') root.querySelector('#add-subject-btn').click();
  });
  root.querySelector('#subject-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act="del-subject"]');
    if (!btn) return;
    const row = btn.closest('[data-subject]');
    const name = row && row.dataset.subject;
    const st = getState();
    if (!name) return;
    if (st.profile.subjects.length <= 1) { toast('至少保留一个科目', 'warn'); return; }
    const used = usedCount(name);
    confirmDialog({
      title: '删除科目',
      message: used > 0
        ? `「${esc(name)}」已被 ${used} 条记录使用。删除后不会删除这些记录，但会从科目列表中移除，确定继续吗？`
        : `确定删除科目「${esc(name)}」吗？`,
      okText: '删除',
      danger: true
    }).then((ok) => {
      if (!ok) return;
      const cur = getState();
      cur.profile.subjects = cur.profile.subjects.filter((x) => x !== name);
      save();
      toast(`已删除科目：${name}`);
      refresh();
    });
  });

  /* ---------- 灵活学习阈值 ---------- */
  root.querySelector('#flex-save').addEventListener('click', () => {
    const highScore = Number(root.querySelector('#flex-high').value) || 4;
    const triggerDays = Number(root.querySelector('#flex-days').value) || 3;
    const st = getState();
    st.profile.flex = { highScore, triggerDays };
    save();
    toast('灵活学习阈值已保存', 'success');
    refresh();
  });

  /* ---------- 数据备份 ---------- */
  root.querySelector('#backup-export').addEventListener('click', async () => {
    try {
      const images = await getAllImages();
      const payload = buildBackupPayload(images);
      downloadFile(`考研工作台备份-${todayStr()}.json`, JSON.stringify(payload));
      toast('备份已导出', 'success');
    } catch (err) {
      toast('导出失败：' + (err.message || '未知错误'), 'error');
    }
  });

  const backupFile = root.querySelector('#backup-file');
  root.querySelector('#backup-import').addEventListener('click', () => backupFile.click());
  backupFile.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    e.target.value = '';
    let obj;
    try {
      obj = JSON.parse(await file.text());
    } catch {
      toast('文件不是有效的 JSON', 'error');
      return;
    }
    if (!obj || obj.app !== 'kaoyan-workbench' || !obj.data) {
      toast('这不是本工作台导出的备份文件', 'error');
      return;
    }
    const ok = await confirmDialog({
      title: '导入备份',
      message: '导入会<b>覆盖当前全部数据</b>（任务、错题、知识点、打卡记录、设置和图片），确定继续吗？',
      okText: '覆盖并导入',
      danger: true
    });
    if (!ok) return;
    try {
      await restoreBackupPayload(obj);
      toast('备份导入成功，正在刷新…', 'success');
      setTimeout(() => location.reload(), 700);
    } catch (err) {
      toast('导入失败：' + (err.message || '未知错误'), 'error');
    }
  });

  root.querySelector('#demo-btn').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: '载入示例数据',
      message: '会覆盖当前的任务、错题、知识点和学习记录（目标设置、科目与壁纸保留），确定载入吗？',
      okText: '载入示例'
    });
    if (!ok) return;
    loadDemoData();
    toast('已载入示例数据', 'success');
    refresh();
  });

  root.querySelector('#reset-btn').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: '清空全部数据',
      message: '将删除全部任务、错题、知识点、打卡记录、图片并恢复默认设置，<b>不可恢复</b>。确定清空吗？',
      okText: '全部清空',
      danger: true
    });
    if (!ok) return;
    resetAll();
    await clearImages();
    toast('已清空全部数据');
    setTimeout(() => location.reload(), 600);
  });
}
