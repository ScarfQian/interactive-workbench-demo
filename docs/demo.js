/* 公开演示的记录全部为示例，日期随浏览器当天更新。 */
(() => {
  "use strict";

  const examples = [
    {
      kind: "task", role: "", title: "整理本周阅读清单", offset: 0,
      status: "待办", next: "标记三篇需要复读的方法文献"
    },
    {
      kind: "item", role: "research", title: "城市绿色转型研究", offset: 14,
      status: "进行中", next: "核对各地区的指标定义",
      body: "示例项目。将政策背景、指标构建和分析结果分别整理到项目资料。",
      fields: { "项目编号": "DEMO-R01", "项目阶段": "指标设计" }
    },
    {
      kind: "item", role: "research", title: "区域创新网络研究", offset: 8,
      status: "进行中", next: "补齐地区间协作的案例",
      body: "示例项目。用同一研究范围核对资料年份与区域名称。",
      fields: { "项目编号": "DEMO-R02", "项目阶段": "资料整理" }
    },
    {
      kind: "task", role: "research", title: "核对样本年份与地区编码", offset: 2,
      status: "进行中", next: "复查两张示例数据字典"
    },
    {
      kind: "event", role: "academic_reports", title: "组会报告 · 研究设计进展", offset: 3,
      status: "待举办", next: "准备报告提纲和一张研究框架图",
      fields: { "开始时间": "14:30", "地点": "线上" }
    },
    {
      kind: "event", role: "conference_organizing", title: "研究方法交流会", offset: 6,
      status: "筹备中", next: "确认议程和讲者分工",
      fields: { "开始时间": "09:00", "地点": "示例会议室" }
    },
    {
      kind: "item", role: "papers", title: "区域协作关系的测度方法", offset: null,
      status: "已录用", body: "用于演示成果登记和详情查看的示例论文。"
    },
    {
      kind: "item", role: "grants", title: "专题调研方法研究", offset: null,
      status: "已结项", fields: { "项目编号": "DEMO-F01" }
    },
    {
      kind: "journal", role: "", title: "本周研究笔记", offset: 0,
      body: "示例笔记。今天整理了研究范围、指标选择和需要确认的材料。"
    },
    {
      kind: "item", role: "shared", title: "文献整理模板", offset: null,
      body: "示例资料条目。实际工作台可登记原件位置、版本和适用范围。"
    }
  ];

  const buckets = { task: "tasks", event: "events", journal: "journals", student: "students", item: "items" };

  function records() {
    const W = window.ProfessorWorkbench;
    const today = W.key(new Date());
    const enabled = new Set(window.WorkbenchDemoConfig.roles.map(role => role.id));
    return examples
      .map(({ offset, ...record }, index) => ({
        id: "demo-" + (index + 1), revision: 1, status: "", next: "", body: "", fields: {},
        date: offset === null ? "" : W.shift(today, offset), ...record
      }))
      .filter(record => !record.role || enabled.has(record.role));
  }

  function openRecord(id) {
    const record = records().find(row => row.id === id);
    if (!record) return;
    const W = window.ProfessorWorkbench;
    const dialog = W.el("dialog", "demo-detail");
    const title = W.el("h2", "", record.title);
    title.id = "demo-record-title";
    dialog.setAttribute("aria-labelledby", title.id);
    const head = W.el("header", "dialog-head");
    head.append(title, W.button("关闭", () => dialog.close(), "text-action"));
    const body = W.el("div", "dialog-body");
    body.append(W.el("p", "muted", [record.date, record.status, "示例记录"].filter(Boolean).join(" · ")));
    if (record.body) body.append(W.el("p", "", record.body));
    for (const [label, value] of [["下一步", record.next], ...Object.entries(record.fields)]) {
      if (!value) continue;
      const line = W.el("p", "next-step");
      line.append(W.el("span", "", label), value);
      body.append(line);
    }
    dialog.append(head, body);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }

  window.WorkbenchDemo = {
    openRecord,
    api: {
      config: async () => window.WorkbenchDemoConfig,
      home: async () => {
        const summary = Object.fromEntries(Object.values(buckets).map(bucket => [bucket, []]));
        for (const record of records()) summary[buckets[record.kind]].push(record);
        return summary;
      },
      list: async (kind, role) => ({
        records: records().filter(record => record.role === role && (!kind || record.kind === kind))
      }),
      studentCards: async () => ({ students: [] })
    }
  };
})();
