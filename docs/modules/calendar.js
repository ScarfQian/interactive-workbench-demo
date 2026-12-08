(() => {
  "use strict";
  const { registerHome, el, button, panel, local, shift, shiftMonth, weekday, time, byDate } = window.ProfessorWorkbench;

  function monthGrid(ctx) {
    const table = el("table", "month-grid");
    table.setAttribute("aria-label", ctx.day.slice(0, 7) + " 月历");
    const head = table.createTHead().insertRow();
    for (const char of "一二三四五六日") {
      const th = el("th", "", char);
      th.scope = "col";
      th.setAttribute("aria-label", "星期" + char);
      head.append(th);
    }
    const counts = new Map();
    for (const r of ctx.rows) if (r.date) counts.set(r.date, (counts.get(r.date) || 0) + 1);
    const start = ctx.day.slice(0, 8) + "01";
    const offset = (local(start).getDay() + 6) % 7;
    const limit = local(shift(shiftMonth(start, 1), -1)).getDate();
    const body = table.createTBody();
    let row;
    for (let pos = 0; pos < Math.ceil((offset + limit) / 7) * 7; pos++) {
      if (pos % 7 === 0) row = body.insertRow();
      const cell = row.insertCell();
      const n = pos - offset + 1;
      if (n < 1 || n > limit) continue;
      const date = start.slice(0, 8) + String(n).padStart(2, "0");
      const count = counts.get(date) || 0;
      const dayButton = button(String(n), () => ctx.selectDay(date, "calendar-selected"), "day-button",
        date + " " + weekday(date) + "，" + count + " 条记录");
      dayButton.dataset.date = date;
      dayButton.setAttribute("aria-pressed", String(date === ctx.day));
      dayButton.tabIndex = date === ctx.day ? 0 : -1;
      if (date === ctx.day) dayButton.id = "calendar-selected";
      if (date === ctx.today) dayButton.setAttribute("aria-current", "date");
      if (count) dayButton.append(el("span", "day-dot"));
      dayButton.addEventListener("keydown", event => {
        const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        let next;
        if (Object.hasOwn(steps, event.key)) next = shift(date, steps[event.key]);
        if (event.key === "PageUp" || event.key === "PageDown") next = shiftMonth(date, event.key === "PageUp" ? -1 : 1);
        if (next) { event.preventDefault(); ctx.selectDay(next, "calendar-selected"); }
      });
      cell.append(dayButton);
    }
    return table;
  }

  registerHome("calendar", ctx => {
    const { root, body } = panel("日历", "", button("新增日程", () => ctx.add("event", ctx.day), "small"));
    const toolbar = el("div", "month-toolbar");
    const prev = button("‹", () => ctx.selectDay(shiftMonth(ctx.day, -1), "prev-month"), "month-arrow", "上个月");
    const next = button("›", () => ctx.selectDay(shiftMonth(ctx.day, 1), "next-month"), "month-arrow", "下个月");
    prev.id = "prev-month";
    next.id = "next-month";
    const back = button("今天", () => ctx.selectDay(ctx.today, "jump-today"), "small", "回到今天");
    back.id = "jump-today";
    toolbar.append(el("h3", "", ctx.day.slice(0, 4) + " 年 " + Number(ctx.day.slice(5, 7)) + " 月"), prev, next, back);
    const dayHeading = el("h3", "day-heading");
    dayHeading.append(time(ctx.day), " · " + weekday(ctx.day));
    const selected = ctx.rows.filter(r => r.date === ctx.day).sort(byDate);
    body.append(toolbar, monthGrid(ctx), dayHeading, ctx.list(selected, "所选日期没有匹配的记录。"));
    return root;
  });
})();
