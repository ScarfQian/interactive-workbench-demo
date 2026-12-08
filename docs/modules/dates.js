(() => {
  "use strict";
  const { registerHome, panel, shift, byDate, isClosed } = window.ProfessorWorkbench;
  registerHome("dates", ctx => {
    const end = shift(ctx.today, 14);
    const rows = ctx.rows.filter(r => r.kind !== "journal" && !isClosed(r) &&
      r.date >= ctx.today && r.date < end).sort(byDate);
    const { root, body } = panel("未来两周节点", ctx.today + " 至 " + shift(end, -1));
    body.append(ctx.list(rows, "这 14 天内没有匹配的截止事项、日程或学生提交。", { materials: true }));
    return root;
  });
})();
