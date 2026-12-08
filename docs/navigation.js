/* 栏目只描述页面和记录归属；持久记录始终使用原有 role 和 id。 */
(() => {
  "use strict";
  const W = window.ProfessorWorkbench;
  const { el, kinds, panel, empty } = W;
  const home = { id: "home", label: "个人主页", view: "home" };
  const personal = { id: "personal", label: "个人事务", view: "personal" };
  const itemTitles = new Map([["research", "项目名称"], ["papers", "题名"], ["awards", "奖项名称"], ["ip", "成果名称"], ["grants", "项目名称"]]);
  const eventFields = new Map([
    ["academic_reports", { title: "报告名称", date: "报告日期" }],
    ["conference_organizing", { title: "会议名称", date: "举办日期" }],
    ["academic_archive", { title: "活动名称", date: "活动日期" }]
  ]);
  const applications = new Set(["award_applications", "ip_applications", "grant_applications"]);

  function flatNavigation(roles) {
    const nodes = [home, personal];
    const ids = new Set(nodes.map(node => node.id));
    for (const role of roles.values()) {
      let id = role.id;
      while (ids.has(id.toLowerCase())) id = "role-" + id;
      ids.add(id.toLowerCase());
      nodes.push({ id, label: role.label, view: "role", role: role.id });
    }
    return nodes;
  }

  function build(definitions, roles) {
    const routes = new Map();
    function branch(entries, parent) {
      const nodes = [];
      for (const entry of entries) {
        const { view, id, label } = entry;
        const role = view === "role" ? entry.role : view === "personal" ? "" : null;
        const children = Array.isArray(entry.children) ? entry.children : [];
        if (view === "role" && !roles.has(role)) {
          nodes.push(...branch(children, parent));
          continue;
        }
        const href = view === "group" ? "#group/" + encodeURIComponent(id)
          : view === "role" ? "#role/" + encodeURIComponent(role) : "#" + view;
        if (routes.has(href)) continue;
        const requested = entry.defaultKind ?? roles.get(role)?.defaultKind;
        const defaultKind = Object.hasOwn(kinds, requested) && (requested !== "student" || role === "students")
          ? requested : role === "students" ? "student" : eventFields.has(role) ? "event" : itemTitles.has(role) ? "item" : "task";
        const node = { id, view, label, role, href, defaultKind, parent, members: new Map() };
        routes.set(href, node);
        if (role !== null) node.members.set(role, node);
        node.children = branch(children, node);
        for (const child of node.children) {
          for (const [key, member] of child.members) node.members.set(key, member);
        }
        nodes.push(node);
      }
      return nodes;
    }
    const configured = Array.isArray(definitions) && definitions.length ? definitions : flatNavigation(roles);
    const roots = branch(configured, null);
    if (!routes.has("#home")) branch([home], null);
    const shared = routes.get("#role/shared");
    return { roots, routes, library: isHomeLibrary(shared) ? shared : null };
  }

  function lineage(node) {
    const path = [];
    for (let current = node; current; current = current.parent) path.unshift(current);
    return path;
  }
  function isHomeLibrary(node) {
    return node?.role === "shared" && lineage(node).some(ancestor => ancestor.view === "home");
  }

  function populate(list, nodes) {
    list.replaceChildren();
    for (const node of nodes) {
      const item = el("li");
      item.dataset.navId = node.id;
      const link = el("a", "wb-nav-link", node.label);
      link.href = node.href;
      if (node.view === "role") link.dataset.role = node.role;
      if (node.view === "home" || node.view === "personal") link.id = node.view + "-link";
      item.append(link);
      if (node.children.length) {
        const children = el("ul", "wb-nav-children");
        populate(children, node.children);
        item.append(children);
      }
      list.append(item);
    }
  }

  function highlight(list, path) {
    const ancestors = new Set(path.slice(0, -1).map(node => node.href));
    const href = path[path.length - 1].href;
    for (const link of list.querySelectorAll("a")) {
      const target = link.getAttribute("href");
      if (target === href) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
      link.parentElement.classList.toggle("is-ancestor", ancestors.has(target));
    }
  }

  function summaryLine(node, records, byRole, today) {
    const students = records.filter(row => row.kind === "student");
    if (students.length && records.every(row => row.role === "students")) {
      const dates = students.map(row => row.date).filter(Boolean).sort();
      const due = dates.find(day => day >= today);
      const risks = students.filter(row => row.fields?.["风险状态"] === "预警").length;
      const submission = due ? "下次提交 " + due : dates.length ? "提交日已过 " + dates.at(-1) : "提交日待定";
      return risks ? "预警 " + risks + " 人 · " + submission : submission;
    }
    const open = records.filter(row => !W.isClosed(row));
    const tasks = open.filter(row => row.kind === "task");
    const members = Array.from(node.members.values());
    if (!tasks.length && node.children.length && members.every(member => member.defaultKind === "item")) {
      return members.filter(member => byRole.has(member.role)).slice(0, 2)
        .map(member => member.label + " " + byRole.get(member.role).length + " 条").join(" · ");
    }
    const dated = open.filter(row => row.date && row.kind !== "journal").sort(W.byDate);
    const late = dated.filter(row => row.date < today && (row.kind === "task" || row.kind === "item")).at(-1);
    const next = late || dated.find(row => row.date >= today);
    const parts = tasks.length ? ["待办 " + tasks.length + " 项"] : [];
    if (next) {
      if (next.kind === "student") parts.push("下次提交 " + next.date);
      else if (next.role === "students") parts.push((late ? "逾期 " : "日期 ") + next.date);
      else parts.push((late ? "逾期 " : "") + next.date + " " + next.title);
    } else if (tasks.length && tasks[0].role !== "students") parts.push(tasks[0].title);
    if (parts.length) return parts.join(" · ");
    const item = open.find(row => row.kind === "item");
    if (item && item.role !== "students") return "事项 · " + item.title;
    const counts = new Map();
    for (const row of records) {
      const label = row.kind === "task" ? "已完成任务" : kinds[row.kind].label;
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Array.from(counts).slice(0, 2).map(([label, n]) => label + " " + n + " 条").join(" · ");
  }

  function overview(title, nodes, rows, note, id, today) {
    const { root, body } = panel(title);
    root.id = id;
    if (note) root.querySelector("header").append(el("span", "section-count", note));
    const byRole = new Map();
    for (const row of rows) {
      if (!byRole.has(row.role)) byRole.set(row.role, []);
      byRole.get(row.role).push(row);
    }
    const grid = el("ul", "column-grid");
    for (const node of nodes) {
      const records = Array.from(node.members.keys()).flatMap(role => byRole.get(role) || []);
      const link = el("a", "column-link");
      link.id = id + "-link-" + node.id;
      link.href = node.href;
      link.dataset.navId = node.id;
      link.append(el("strong", "column-name", node.label), el("span", "column-count", records.length + " 条记录"));
      if (records.length) {
        const line = el("span", "column-summary", summaryLine(node, records, byRole, today));
        line.title = line.textContent;
        link.append(line);
      }
      const item = el("li");
      item.append(link);
      grid.append(item);
    }
    body.append(nodes.length ? grid : empty("当前没有启用的子栏目。"));
    return root;
  }

  function recordType(kind, node) {
    const base = kinds[kind];
    const role = node?.role;
    if (kind === "event" && eventFields.has(role)) return { label: node.label, ...eventFields.get(role) };
    if (kind === "task" && role === "research_plan") return { label: "计划", title: "计划名称", date: "计划日期" };
    if (kind === "task" && applications.has(role)) return { label: "申报事项", title: "申报名称", date: "申报截止日期" };
    if (kind === "item" && isHomeLibrary(node)) return { ...base, label: "资料", title: "资料名称" };
    if (kind !== "item" || !node || (node.defaultKind !== "item" && !itemTitles.has(node.role))) return base;
    const label = node.role === "awards" && !node.label.endsWith("记录") ? node.label + "记录" : node.label;
    return { ...base, label, title: itemTitles.get(node.role) || base.title };
  }

  W.navigation = { build, lineage, populate, highlight, overview, recordType };
})();
