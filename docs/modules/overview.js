(() => {
  "use strict";
  const { registerHome, el, panel, isClosed } = window.ProfessorWorkbench;
  registerHome("overview", ctx => {
    const { root, body } = panel("工作概览");
    const metrics = [
      ["task", "待办任务", ctx.rows.filter(r => r.kind === "task" && !isClosed(r)).length],
      ["event", "日程", ctx.rows.filter(r => r.kind === "event").length],
      ["journal", "日记", ctx.rows.filter(r => r.kind === "journal").length],
      ["item", "项目事项", ctx.rows.filter(r => r.kind === "item").length]
    ];
    const list = el("dl", "metrics overview-grid");
    for (const [kind, label, count] of metrics) {
      const group = el("div", "overview-card");
      group.dataset.kind = kind;
      group.append(el("dt", "", label), el("dd", "", count));
      list.append(group);
    }
    body.append(list);
    return root;
  });
})();
