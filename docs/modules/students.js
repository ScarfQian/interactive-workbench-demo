(() => {
  "use strict";
  const { registerHome, el, button, panel, empty, byDate, time } = window.ProfessorWorkbench;
  const labels = ["姓名", "培养类型", "当前阶段", "下次提交", "风险状态"];
  registerHome("students", ctx => {
    if (!ctx.roles.has("students")) return null;
    const { root, body } = panel("学生论文进度与预警", "", button("新增学生", () => ctx.add("student", ""), "small"));
    const rows = ctx.rows.filter(r => r.kind === "student").sort(byDate);
    if (!rows.length) {
      body.append(empty("当前没有匹配的学生记录。可从“新增学生”登记论文进度。"));
      return root;
    }
    const table = el("table", "student-table");
    table.setAttribute("aria-label", "学生论文进度与风险状态");
    const header = table.createTHead().insertRow();
    for (const text of labels) {
      const cell = el("th", "", text);
      cell.scope = "col";
      header.append(cell);
    }
    const tbody = table.createTBody();
    for (const r of rows) {
      const tr = tbody.insertRow();
      const name = button(r.title, () => ctx.open(r.id), "record-link", "编辑学生 " + r.title);
      const values = [name, r.fields?.["培养类型"], r.fields?.["当前阶段"], r.date ? time(r.date) : null, r.fields?.["风险状态"]];
      values.forEach((value, i) => {
        const cell = tr.insertCell();
        const mobile = el("span", "mobile-label", labels[i]);
        mobile.setAttribute("aria-hidden", "true");
        cell.append(mobile, value || "未填写");
      });
    }
    body.append(table);
    return root;
  });
})();
