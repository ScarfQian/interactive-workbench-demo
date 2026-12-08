/* 所有组件共用同源接口和本地日历，不在浏览器中保存业务数据。 */
(() => {
  "use strict";
  const demo = window.WorkbenchDemo;
  const homeModules = new Map();
  const loadingModules = new Map();
  const kinds = Object.freeze({
    task: { label: "任务", title: "任务名称", date: "截止日期" },
    event: { label: "日程", title: "日程名称", date: "日程日期" },
    journal: { label: "日记", title: "日记标题", date: "日记日期" },
    student: { label: "学生", title: "姓名", date: "下次提交" },
    item: { label: "项目事项", title: "事项名称", date: "节点日期" }
  });
  const studentFields = ["培养类型", "当前阶段", "风险状态"];
  const topicField = "业务分类";
  const topicNames = role => (role?.topics || []).map(topic => topic.name);
  const buckets = { task: "tasks", event: "events", journal: "journals", student: "students", item: "items" };
  const get = id => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(text, action, className, accessibleName) {
    const node = el("button", className, text);
    node.type = "button";
    if (accessibleName) node.setAttribute("aria-label", accessibleName);
    node.addEventListener("click", action);
    return node;
  }
  function segments(label, className) {
    const group = el("div", "citation-name-toggle " + className);
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    group.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const choices = Array.from(group.querySelectorAll("button:not(:disabled)"));
      const current = choices.indexOf(event.target);
      if (current < 0) return;
      event.preventDefault();
      let index = current;
      if (event.key === "Home") index = 0;
      if (event.key === "End") index = choices.length - 1;
      if (event.key === "ArrowLeft") index = (current + choices.length - 1) % choices.length;
      if (event.key === "ArrowRight") index = (current + 1) % choices.length;
      choices[index].focus();
      choices[index].click();
    });
    return group;
  }
  function panel(title, subtitle, action) {
    const root = el("section", "panel work-section");
    const heading = el("header", "panel-head section-header");
    heading.append(el("h2", "section-title", title));
    if (action && !demo) {
      action.classList.add("text-action");
      heading.append(action);
    }
    const body = el("div", "panel-body");
    if (subtitle) body.append(el("p", "subtitle", subtitle));
    root.append(heading, body);
    return { root, body };
  }
  const empty = message => el("p", "empty", message);

  function key(date) {
    return [String(date.getFullYear()).padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")].join("-");
  }
  function local(day) {
    const [y, m, d] = day.split("-").map(Number);
    const date = new Date(0);
    date.setHours(12, 0, 0, 0);
    date.setFullYear(y, m - 1, d);
    return date;
  }
  function validDay(day) {
    return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && key(local(day)) === day;
  }
  function shift(day, count) {
    const date = local(day);
    date.setDate(date.getDate() + count);
    return key(date);
  }
  function shiftMonth(day, count) {
    const date = local(day);
    const target = new Date(date.getTime());
    target.setDate(1);
    target.setMonth(target.getMonth() + count + 1, 0);
    target.setDate(Math.min(date.getDate(), target.getDate()));
    return key(target);
  }
  const monday = day => shift(day, -((local(day).getDay() + 6) % 7));
  const weekday = day => "星期" + "日一二三四五六"[local(day).getDay()];
  function time(day) {
    const node = el("time", "date-value", day);
    node.dateTime = day;
    return node;
  }
  function byDate(a, b) {
    if (a.date === b.date) {
      const left = a.kind === "event" ? a.fields?.["开始时间"] || "" : "";
      const right = b.kind === "event" ? b.fields?.["开始时间"] || "" : "";
      if (left === right) return 0;
      if (!left || !right) return left ? -1 : 1;
      return left < right ? -1 : 1;
    }
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date < b.date ? -1 : 1;
  }

  async function request(path, method = "GET", body) {
    const options = { method, mode: "same-origin", credentials: "same-origin", cache: "no-store" };
    if (body !== undefined) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(body);
    }
    let response;
    try {
      response = await fetch(path, options);
    } catch {
      throw new Error("无法连接本机工作台服务。请确认服务正在运行，再刷新数据。");
    }
    const text = await response.text();
    let value = {};
    if (text) {
      try { value = JSON.parse(text); }
      catch { throw new Error("工作台服务返回了无法读取的响应（HTTP " + response.status + "）。"); }
    }
    if (!response.ok) {
      const error = new Error(value.error || "请求失败（HTTP " + response.status + "）。");
      error.status = response.status;
      throw error;
    }
    return value;
  }
  const pathFor = id => "/api/records/" + encodeURIComponent(id);
  const api = Object.freeze(demo?.api ?? {
    config: () => request("/api/config"),
    home: () => request("/api/home"),
    studentCards: () => request("/api/student-cards"),
    list: (kind, role) => {
      const filters = new URLSearchParams({ role });
      if (kind) filters.set("kind", kind);
      return request("/api/records?" + filters);
    },
    detail: id => request(pathFor(id)),
    create: value => request("/api/records", "POST", value),
    update: (id, patch) => request(pathFor(id), "PUT", patch),
    remove: (id, revision) => request(pathFor(id), "DELETE", { revision }),
    restore: (id, revision) => request(pathFor(id) + "/restore", "POST", { revision }),
    archivePreview: id => request(pathFor(id) + "/archive"),
    archive: (id, confirmation) => request(pathFor(id) + "/archive", "POST", confirmation)
  });

  const isClosed = row => row.status === "已完成" || row.status === "已结项";

  function enabledRow(row, roles) {
    if (!row || row.archivedTo || !Object.hasOwn(kinds, row.kind)) return false;
    if (row.kind === "student" && row.role !== "students") return false;
    return row.role === "" || roles.has(row.role);
  }
  function homeRows(data, roles) {
    const unique = new Map();
    for (const bucket of Object.values(buckets)) {
      for (const row of data[bucket] || []) {
        if (enabledRow(row, roles) && !unique.has(row.id)) unique.set(row.id, row);
      }
    }
    return Array.from(unique.values());
  }
  function filterRows(rows, scope, query, roles) {
    const fold = text => String(text || "").normalize("NFKC").toLowerCase();
    const words = fold(query).trim().split(/\s+/u).filter(Boolean);
    return rows.filter(row => {
      if (scope !== null && row.role !== scope) return false;
      if (!words.length) return true;
      const values = row.kind === "student" ? [row.title, row.date, ...studentFields.map(name => row.fields?.[name])]
        : [row.title, row.date, row.status, row.next, row.role ? roles.get(row.role)?.label : "个人",
          row.kind === "event" ? row.fields?.["开始时间"] : "", row.kind === "event" ? row.fields?.["地点"] : ""];
      values.push(row.fields?.[topicField]);
      const haystack = fold(values.join(" "));
      return words.every(word => haystack.includes(word));
    });
  }
  function registerHome(id, render) {
    if (homeModules.has(id)) throw new Error("主页组件重复注册：" + id);
    homeModules.set(id, render);
  }
  // 新组件只需提供同名脚本、注册渲染函数，并由 manifest.home 选用。
  function loadHomeModule(id) {
    if (homeModules.has(id)) return Promise.resolve();
    if (!/^[a-z][a-z0-9_-]*$/.test(id)) return Promise.reject(new Error("主页组件名称无效。"));
    if (loadingModules.has(id)) return loadingModules.get(id);
    const script = document.createElement("script");
    script.src = "./modules/" + id + ".js";
    const ready = new Promise((resolve, reject) => {
      script.onload = () => homeModules.has(id) ? resolve() : reject(new Error("主页组件尚未注册：" + id));
      script.onerror = () => reject(new Error("无法载入主页组件：" + id));
    }).finally(() => { loadingModules.delete(id); script.remove(); });
    loadingModules.set(id, ready);
    document.head.append(script);
    return ready;
  }
  window.ProfessorWorkbench = {
    get, el, button, segments, panel, empty, key, local, validDay, shift, shiftMonth, monday, weekday, time, byDate,
    kinds, studentFields, topicField, topicNames, api, demo, homeRows, enabledRow, isClosed, filterRows, registerHome, loadHomeModule, homeModules
  };
})();
