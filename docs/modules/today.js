(() => {
  "use strict";
  const { registerHome, el, button, segments, panel, monday, shift, byDate, isClosed } = window.ProfessorWorkbench;
  registerHome("today", ctx => {
    const start = monday(ctx.today);
    const end = shift(start, 7);
    const open = ctx.rows.filter(r => r.kind === "task" && !isClosed(r)).sort(byDate);
    const overdue = open.filter(r => r.date && r.date < ctx.today);
    const today = open.filter(r => r.date === ctx.today);
    const week = open.filter(r => (r.date >= start && r.date < end) || r.fields?.["重点周"] === start);
    const { root, body } = panel("今日与本周任务", start + " 至 " + shift(start, 6),
      button("新增任务", () => ctx.add("task", ctx.today), "small"));
    const choices = segments("任务时间范围", "segments");
    for (const [id, label, count] of [["day", "今日待办", overdue.length + today.length], ["week", "本周重点", week.length]]) {
      const choice = button(label + " · " + count, () => ctx.setPeriod(id));
      choice.id = "period-" + id;
      choice.setAttribute("aria-pressed", String(id === ctx.period));
      choices.append(choice);
    }
    body.append(choices);
    if (ctx.period === "day") {
      body.append(el("h3", overdue.length ? "list-heading overdue" : "list-heading", "逾期待办 · " + overdue.length),
        ctx.list(overdue, "没有逾期的待办任务。"),
        el("h3", "list-heading", "今天到期 · " + today.length),
        ctx.list(today, "今天没有到期的待办任务。"));
    } else {
      body.append(ctx.list(week, "本周暂无匹配的到期任务或已标记的重点任务。"));
    }
    return root;
  });
})();
