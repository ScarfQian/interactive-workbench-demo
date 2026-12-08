(() => {
  "use strict";
  const W = window.ProfessorWorkbench;
  const { get, el, button, empty, api, demo, kinds, time, byDate, navigation, topicField, topicNames } = W;
  if (demo) document.querySelector(".wb-doc-nav").hidden = true;
  const archiveLedgers = new Set(["grants", "academic_archive"]);
  const ledgerTitles = new Map([
    ["research", "在研项目台账"], ["academic_reports", "报告台账"], ["conference_organizing", "会议台账"],
    ["grants", "项目基金台账"], ["academic_archive", "活动档案"], ["research_plan", "独立计划"]
  ]);
  const researchRoles = new Set(["research", "academic_reports", "conference_organizing",
    "award_applications", "ip_applications", "grant_applications"]);
  const today = W.key(new Date());
  const state = {
    config: null, roles: new Map(), navigation: null, node: null, home: [], scoped: null, view: "home", role: "",
    kind: "task", topic: null, scope: null, query: "", today, day: today, period: "day", researchPeriod: "week",
    studentRoster: null
  };
  const pending = new Set();
  const content = get("content");
  let readTicket = 0;
  let clockTimer;
  const localTime = now => now.toLocaleTimeString("zh-CN", {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  });
  const welcomeText = now => `现在是 ${localTime(now)}，祝您工作愉快！`;
  const announce = message => { get("feedback").textContent = message; };
  function showError(message) {
    get("load-error").hidden = !message;
    get("load-error").textContent = message;
  }
  function roleLabel(role) { return state.roles.get(role)?.label || "个人"; }
  function recordType(kind, role) {
    return navigation.recordType(kind, state.navigation?.routes.get("#role/" + encodeURIComponent(role)));
  }
  const creationKind = () => state.kind ?? state.node.defaultKind;
  function readStatus(status, text) {
    const node = get("read-state");
    node.dataset.state = status;
    node.textContent = text;
  }

  function installConfig(config) {
    state.config = config;
    state.roles = new Map((config.roles || []).map(role => [role.id, role]));
    state.navigation = navigation.build(config.navigation, state.roles);
    const title = config.title || "个人工作台";
    const name = (config.displayName || "").trim();
    document.title = get("site-title").textContent = title;
    get("brand-person").textContent = name;
    get("brand-person").hidden = !name || title.includes(name);
    get("version").textContent = config.appVersion ? "版本 " + config.appVersion : "";
    const appearance = config.appearance || {};
    document.documentElement.dataset.homeHeader = appearance.homeHeader === "banner" ? "banner" : "plain";
    document.documentElement.dataset.density = ["compact", "紧凑"].includes(appearance.density) ? "compact" : "comfortable";
    navigation.populate(get("role-nav"), state.navigation.roots);
    const select = get("scope");
    select.replaceChildren();
    function addScope(value, label) {
      const option = el("option", "", label);
      option.value = value;
      select.append(option);
    }
    addScope("*", "全部身份");
    addScope("", "个人");
    const library = state.navigation.library;
    for (const role of state.roles.values()) {
      if (role.id !== library?.role) addScope(role.id, role.label);
    }
    if (state.scope && (!state.roles.has(state.scope) || state.scope === library?.role)) state.scope = null;
    select.value = state.scope === null ? "*" : state.scope;
  }

  function readRoute() {
    const { routes } = state.navigation;
    const node = routes.get(window.location.hash) || routes.get("#home");
    if (window.location.hash !== node.href) history.replaceState(null, "", node.href);
    if (!state.node || node.href !== state.node.href || node.defaultKind !== state.node.defaultKind) {
      state.kind = archiveLedgers.has(node.role) ? null : node.defaultKind;
      state.topic = null;
      state.scoped = null;
      state.studentRoster = null;
    }
    state.node = node;
    state.view = document.documentElement.dataset.view = node.view;
    state.role = node.role ?? "";
  }
  function heading() {
    const home = state.view === "home";
    const role = state.roles.get(state.role);
    const config = state.config;
    const currentPage = state.node.label;
    const name = (config.displayName || "").trim();
    const greeting = name ? "你好，" + name : "你好";
    get("page-title").textContent = home ? greeting : currentPage;
    const path = navigation.lineage(state.node);
    const crumb = get("crumb-page");
    crumb.textContent = currentPage;
    const crumbs = crumb.parentElement;
    const rootLink = crumbs.firstElementChild;
    crumbs.replaceChildren(rootLink);
    for (const parent of path.slice(0, -1)) {
      const link = el("a", "", parent.label);
      link.href = parent.href;
      crumbs.append(link);
    }
    crumbs.append(crumb);
    const subtitle = home ? welcomeText(new Date()) : role?.purpose;
    get("profile").textContent = subtitle || "";
    get("profile").hidden = !subtitle;
    get("role-guide").hidden = Boolean(demo) || !role;
    if (role) get("role-guide").href = "/role-guide/" + encodeURIComponent(role.id);
    const library = state.navigation.library;
    const libraryLink = get("shared-library");
    libraryLink.hidden = !home || !library;
    if (library) {
      libraryLink.href = library.href;
      libraryLink.textContent = library.label;
    }
    navigation.highlight(get("role-nav"), path);
    get("scope-field").hidden = !home;
    get("filters").hidden = false;
    const group = state.view === "group";
    get("create").hidden = Boolean(demo);
    get("create").disabled = group && !state.node.members.size;
    const profile = state.role === "students" && creationKind() === "student";
    document.documentElement.toggleAttribute("data-student-board", profile);
    get("create").textContent = profile ? "Add Student" : group ? "选择栏目新增" : home ? "新增记录" : "新增" + recordType(creationKind(), state.role).label;
    get("search").placeholder = profile ? "姓名、学号、培养类型或研究方向" : "标题、分类、日期等";
  }

  async function refresh(withConfig = false) {
    const ticket = ++readTicket;
    content.setAttribute("aria-busy", "true");
    readStatus("loading", "正在读取…");
    try {
      const [config, summary] = await Promise.all([
        withConfig || !state.config ? api.config() : state.config, api.home()
      ]);
      if (ticket !== readTicket) return;
      if (config !== state.config) installConfig(config);
      readRoute();
      state.home = W.homeRows(summary, state.roles);
      if (state.view === "home") {
        const selected = (config.home || []).filter(id => id !== "students" || state.roles.has("students"));
        await Promise.all([...new Set(selected)].map(W.loadHomeModule));
        if (ticket !== readTicket) return;
      }
      const hasLedger = state.view === "personal" || state.view === "role";
      const [ledger, studentRoster] = await Promise.all([
        hasLedger ? api.list(null, state.role) : null,
        state.role === "students" ? api.studentCards() : null
      ]);
      if (ticket !== readTicket) return;
      state.scoped = ledger?.records ?? null;
      state.studentRoster = studentRoster;
      showError("");
      heading();
      render();
      readStatus("ready", demo ? "在线演示 · 示例数据" : "已读取 " + localTime(new Date()));
    } catch (error) {
      if (ticket === readTicket) {
        readStatus("error", "读取失败");
        showError(error.message + " 可使用“刷新数据”重试。");
        if (state.config) { heading(); render(); }
      }
    } finally {
      if (ticket === readTicket) content.setAttribute("aria-busy", "false");
    }
  }
  async function changed(message) {
    announce(message);
    await refresh();
  }
  function offerRestore(record, response) {
    const note = el("div", "undo-note");
    const message = el("span", "", "已删除「" + record.title + "」。");
    const restore = button("撤销删除", async () => {
      restore.disabled = true;
      try {
        let revision = response.record?.revision ?? response.revision;
        if (revision == null) revision = (await api.detail(record.id)).record.revision;
        await api.restore(record.id, revision);
      } catch (error) {
        restore.disabled = false;
        message.textContent = error.message;
        await refresh();
        return;
      }
      note.remove();
      await changed("已恢复「" + record.title + "」。");
    }, "small", "撤销删除 " + record.title);
    note.append(message, restore, button("关闭", () => note.remove(), "plain", "关闭撤销提示"));
    get("undo-area").prepend(note);
  }
  const editor = W.makeEditor({ roles: () => state.roles, recordType, changed, deleted: offerRestore });
  function archivePath({ targetRole, targetLabel }) {
    const node = state.navigation.routes.get("#role/" + encodeURIComponent(targetRole));
    const parents = node ? navigation.lineage(node).slice(0, -1).map(parent => parent.label) : [];
    return [...parents, targetLabel].join(" → ");
  }
  const archive = W.makeArchiveDialog?.({
    destination: archivePath,
    completed(record, preview) {
      announce("已将「" + preview.record.title + "」归档至「" + archivePath(preview) + "」。");
      const view = button("查看归档记录", () => editor.edit(record.id), "text-action");
      get("feedback").append(" ", view);
      view.focus();
      refresh();
    }
  });
  const picker = get("column-picker");
  const target = get("column-target");
  function chooseColumn() {
    const prompt = el("option", "", "请选择栏目");
    prompt.value = "";
    target.replaceChildren(prompt);
    for (const entry of state.node.members.values()) {
      const path = navigation.lineage(entry);
      const label = path.slice(path.indexOf(state.node) + 1).map(node => node.label).join(" / ");
      const option = el("option", "", label);
      option.value = entry.href;
      target.append(option);
    }
    get("choose-column").disabled = true;
    picker.showModal();
    target.focus();
  }
  target.addEventListener("change", () => { get("choose-column").disabled = !target.value; });
  get("cancel-column").addEventListener("click", () => picker.close());
  get("column-form").addEventListener("submit", event => {
    event.preventDefault();
    const entry = state.navigation.routes.get(target.value);
    if (!entry || state.view !== "group" || !state.node.members.has(entry.role)) return;
    picker.close();
    editor.create(entry.defaultKind, entry.role, entry.defaultKind === "student" ? "" : state.today);
  });
  function add(kind, date) {
    if (demo) return;
    if (state.view === "group") { chooseColumn(); return; }
    const role = state.view === "home" ? state.scope || "" : state.role;
    editor.create(kind, role, kind === "student" ? "" : date);
  }

  async function quick(row, finish) {
    if (pending.has(row.id)) return;
    pending.add(row.id);
    render();
    const patch = finish ? { status: "已完成" } : { date: W.shift(row.date || state.today, 1) };
    let failure = "";
    try { await api.update(row.id, { revision: row.revision, ...patch }); }
    catch (error) { failure = error.message; }
    pending.delete(row.id);
    if (!failure) announce(finish ? "已完成「" + row.title + "」。" : "已将「" + row.title + "」顺延至 " + patch.date + "。");
    await refresh();
    if (failure) showError(failure);
  }

  function recordList(rows, noRecords, options = {}) {
    if (!rows.length) return empty(noRecords);
    const list = el("ul", "records");
    for (const row of rows) {
      const li = el("li", "record");
      li.dataset.recordId = row.id;
      const date = el("div", "row-date");
      if (row.date) date.append(time(row.date), el("small", "", W.weekday(row.date)));
      else date.append(el("span", "", "日期待定"));
      const copy = el("div", "record-copy");
      const type = recordType(row.kind, row.role);
      const openRecord = demo ? demo.openRecord : editor.edit;
      const title = button(row.title, () => openRecord(row.id), "record-link", (demo ? "查看" : "编辑") + type.label + " " + row.title);
      const meta = el("div", "record-meta");
      meta.append(el("span", "kind-tag", type.label));
      if (type.label !== roleLabel(row.role)) meta.append(el("span", "", roleLabel(row.role)));
      if (options.showTopic) meta.append(el("span", "", row.fields?.[topicField] || "未分类"));
      if (row.kind !== "student" && row.status) meta.append(el("span", "", row.status));
      if (row.kind === "task" && row.fields?.["重点周"] === W.monday(state.today)) meta.append(el("span", "focus-mark", "本周重点"));
      copy.append(title);
      const filed = archiveLedgers.has(row.role) && W.isClosed(row);
      if (row.kind !== "student" && !filed && (options.materials || row.next || row.kind === "task")) {
        const detail = el("p", "next-step");
        detail.append(el("span", "", options.materials ? "需要准备材料" : "下一步"), row.next || "待填写");
        copy.append(detail);
      }
      if (row.kind === "event") {
        const timing = el("div", "event-place");
        const start = row.fields?.["开始时间"];
        const location = row.fields?.["地点"];
        if (start) timing.append(el("span", "", "开始时间 " + start));
        if (location) timing.append(el("span", "", "地点 " + location));
        if (timing.childElementCount) copy.append(timing);
      }
      if (row.kind === "student" && !options.materials) {
        const info = W.studentFields.map(key => row.fields?.[key]).filter(Boolean).join(" · ");
        if (info) copy.append(el("p", "next-step", info));
      }
      copy.append(meta);
      li.append(date, copy);
      const taskActions = !demo && row.kind === "task" && !W.isClosed(row);
      const canArchive = !demo && archive && state.roles.has(state.config.archiveTargets?.[row.role]);
      if (taskActions || canArchive) {
        const actions = el("div", "row-actions");
        const busy = pending.has(row.id);
        if (taskActions) {
          if (row.role !== "conference_organizing") {
            const done = button("完成", () => quick(row, true), "text-action", "完成任务 " + row.title);
            done.disabled = busy;
            actions.append(done);
          }
          const defer = button("顺延一天", () => quick(row, false), "text-action", "顺延一天 " + row.title);
          defer.disabled = busy;
          defer.title = "从截止日期顺延一天。日期待定的任务从今天算起。";
          actions.append(defer);
        }
        if (canArchive) {
          const action = button("归档", () => archive(row), "text-action", "归档 " + row.title);
          action.disabled = busy;
          actions.append(action);
        }
        li.append(actions);
      }
      list.append(li);
    }
    return list;
  }

  function selectDay(day, focusId) {
    if (!W.validDay(day)) return;
    state.day = day;
    render();
    get(focusId)?.focus({ preventScroll: true });
  }
  function setPeriod(period) {
    state.period = period;
    render();
    get("period-" + period)?.focus({ preventScroll: true });
  }
  function renderHome() {
    const grid = el("div", "home-grid");
    const library = state.navigation.library;
    const business = library ? state.home.filter(row => row.role !== library.role) : state.home;
    const ctx = {
      rows: W.filterRows(business, state.scope, state.query, state.roles), roles: state.roles,
      day: state.day, today: state.today, period: state.period,
      selectDay, setPeriod, add, open: demo ? demo.openRecord : editor.edit, list: recordList
    };
    const columns = state.navigation.roots.filter(node => node.view !== "home");
    const filtered = state.scope !== null || state.query.trim();
    grid.append(navigation.overview("各栏概览", columns, ctx.rows, filtered ? "按当前筛选统计" : "", "column-overview", state.today));
    for (const id of new Set(state.config.home || [])) {
      const section = W.homeModules.get(id)?.(ctx);
      if (!section) continue;
      section.dataset.module = id;
      grid.append(section);
    }
    return grid;
  }
  function childColumns() {
    const candidates = state.home.filter(row => state.node.members.has(row.role));
    const rows = W.filterRows(candidates, null, state.query, state.roles);
    const note = state.view === "group" ? rows.length + (state.query.trim() ? " 条匹配记录" : " 条记录") : "";
    return navigation.overview("子栏目", state.node.children, rows, note, "child-columns", state.today);
  }
  function ledgerTopicPicker(scoped) {
    const role = state.roles.get(state.role);
    const names = new Set(topicNames(role));
    for (const row of scoped) {
      const name = row.fields?.[topicField];
      if (name) names.add(name);
    }
    if (!names.size) {
      state.topic = null;
      return null;
    }
    if (state.scoped !== null && state.topic && !names.has(state.topic)) state.topic = null;
    const field = el("div", "ledger-topic");
    const label = el("label", "control-label", topicField);
    const select = el("select");
    label.htmlFor = select.id = "topic-filter";
    select.append(new Option("全部分类", "*", false, state.topic === null), new Option("未分类", "", false, state.topic === ""));
    for (const name of names) select.add(new Option(name, name, false, state.topic === name));
    select.addEventListener("change", () => {
      state.topic = select.selectedIndex === 0 ? null : select.value;
      render();
    });
    field.append(label, select);
    return field;
  }
  function renderResearchPlan() {
    const { root, body } = W.panel("近期科研节点");
    root.classList.add("research-due");
    root.dataset.module = "research-due";
    const ranges = W.segments("科研节点时间范围", "segments");
    for (const [id, label] of [["week", "本周"], ["month", "本月"]]) {
      const choice = button(label, () => {
        state.researchPeriod = id;
        render();
      });
      choice.id = "research-period-" + id;
      choice.setAttribute("aria-pressed", String(state.researchPeriod === id));
      ranges.append(choice);
    }
    const today = state.today;
    const end = state.researchPeriod === "week" ? W.shift(W.monday(today), 7)
      : W.shiftMonth(today.slice(0, 8) + "01", 1);
    const members = state.navigation.routes.get("#group/research_work")?.members ?? researchRoles;
    const upcoming = state.home.filter(row => row.role !== state.role && members.has(row.role) &&
      ["task", "event", "item"].includes(row.kind) && !W.isClosed(row) && row.date >= today && row.date < end);
    const rows = W.filterRows(upcoming, null, state.query, state.roles).sort(byDate);
    body.append(ranges, el("p", "subtitle", today + " 至 " + W.shift(end, -1)),
      recordList(rows, "这段时间没有匹配的科研节点。"));
    return root;
  }
  function renderRole() {
    const studentView = state.role === "students" && state.kind === "student";
    const shell = el("section", studentView ? "panel ledger student-ledger" : "panel ledger");
    const head = el("header", "panel-head section-header");
    const title = ledgerTitles.get(state.role) ?? (state.view === "role" ? "业务台账" : "个人记录");
    head.append(el("h2", "section-title", title));
    const tools = el("div", "view-tools");
    const tabs = W.segments("台账记录类型", "kind-picker");
    tools.append(el("span", "control-label", "记录类型"), tabs);
    const ledgerKinds = Object.keys(kinds).filter(kind => kind !== "student" || state.role === "students");
    if (archiveLedgers.has(state.role)) ledgerKinds.unshift(null);
    for (const kind of ledgerKinds) {
      const tab = button(kind === null ? "全部" : recordType(kind, state.role).label, () => {
        if (state.kind === kind) return;
        state.kind = kind;
        heading();
        render();
        get(tab.id)?.focus({ preventScroll: true });
        refresh();
      });
      tab.id = "kind-" + (kind ?? "all");
      tab.setAttribute("aria-pressed", String(state.kind === kind));
      tabs.append(tab);
    }
    const scoped = (state.scoped || []).filter(r => r.role === state.role && W.enabledRow(r, state.roles));
    const picker = ledgerTopicPicker(scoped);
    if (picker) tools.append(picker);
    const body = el("div", "panel-body");
    if (studentView) {
      body.append(W.studentCards.render({
        roster: state.studentRoster, today: state.today, query: state.query, edit: editor.edit
      }));
    } else if (state.scoped === null) body.append(empty("正在读取台账…"));
    else {
      const matches = scoped.filter(row => (state.kind === null || row.kind === state.kind) &&
        (state.topic === null || (row.fields?.[topicField] || "") === state.topic));
      const rows = W.filterRows(matches, state.role, state.query, state.roles).sort(byDate);
      head.append(el("span", "section-count", rows.length + " 条"));
      const filtered = state.topic !== null || state.query.trim();
      const label = state.kind === null ? "记录" : recordType(state.kind, state.role).label;
      body.append(recordList(rows, filtered ? "没有符合当前筛选条件的记录。" : "台账暂无" + label + "。可在页首新增。", { showTopic: !!picker }));
    }
    shell.append(tools);
    if (studentView) shell.setAttribute("aria-label", "学生档案");
    else shell.append(head);
    shell.append(body);
    return shell;
  }
  function render() {
    if (!state.config) return;
    const focused = content.contains(document.activeElement) ? document.activeElement : null;
    const activeRow = focused?.closest(".record");
    const owner = focused?.closest("[data-module], .ledger");
    if (state.view === "home") content.replaceChildren(renderHome());
    else if (state.view === "group") content.replaceChildren(childColumns());
    else {
      const sections = [];
      if (state.node.children.length) sections.push(childColumns());
      if (state.role === "research_plan") sections.push(renderResearchPlan());
      sections.push(renderRole());
      content.replaceChildren(...sections);
    }
    if (focused?.id) get(focused.id)?.focus({ preventScroll: true });
    else if (activeRow && owner) {
      const section = Array.from(content.querySelectorAll("[data-module], .ledger")).find(n => n.dataset.module === owner.dataset.module);
      const row = Array.from(section?.querySelectorAll(".record") || []).find(n => n.dataset.recordId === activeRow.dataset.recordId);
      const next = row?.querySelector(".record-link") || section?.querySelector('button[aria-pressed="true"], button');
      next?.focus({ preventScroll: true });
    }
  }
  get("scope").addEventListener("change", event => {
    state.scope = event.target.value === "*" ? null : event.target.value;
    render();
  });
  function searchRecords() {
    state.query = get("search").value;
    get("clear-search").disabled = !state.query.length;
    render();
  }
  get("search").addEventListener("input", searchRecords);
  get("clear-search").addEventListener("click", () => {
    get("search").value = "";
    searchRecords();
    get("search").focus();
  });
  get("create").addEventListener("click", () => add(state.view === "home" ? "task" : creationKind(), state.view === "home" ? state.day : state.today));
  get("refresh").addEventListener("click", () => refresh(true));
  document.querySelector(".skip").addEventListener("click", event => { event.preventDefault(); get("main").focus(); });
  window.addEventListener("hashchange", () => {
    if (!state.config) return;
    get("nav-toggle").checked = false;
    if (picker.open) picker.close();
    readRoute();
    heading();
    render();
    get("main").focus({ preventScroll: true });
    window.scrollTo(0, 0);
    refresh();
  });
  get("role-nav").addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || link.hash !== location.hash || !get("nav-toggle").checked) return;
    get("nav-toggle").checked = false;
    get("main").focus();
  });
  function updateDateTime() {
    const now = new Date();
    const day = W.key(now);
    const localDay = get("local-day");
    if (localDay.dateTime !== day) {
      localDay.dateTime = localDay.textContent = day;
      get("weekday").textContent = W.weekday(day);
    }
    if (day !== state.today) {
      if (state.day === state.today) state.day = day;
      state.today = day;
      if (state.config) { heading(); render(); }
    }
    if (state.config && state.view === "home") {
      get("profile").textContent = welcomeText(now);
    }
    const minute = 60_000;
    clearTimeout(clockTimer);
    clockTimer = setTimeout(updateDateTime, minute - now.getTime() % minute);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { updateDateTime(); refresh(); }
  });
  updateDateTime();
  refresh(true);
})();
