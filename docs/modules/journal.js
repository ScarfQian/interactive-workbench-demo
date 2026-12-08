(() => {
  "use strict";
  const { registerHome, el, button, panel, validDay } = window.ProfessorWorkbench;
  registerHome("journal", ctx => {
    const { root, body } = panel("日记", "", button("写日记", () => ctx.add("journal", ctx.day), "small"));
    const picker = el("div", "journal-date");
    const label = el("label", "", "日记日期");
    const input = el("input");
    label.htmlFor = input.id = "journal-day";
    input.type = "date";
    input.value = ctx.day;
    input.addEventListener("change", () => {
      if (validDay(input.value)) ctx.selectDay(input.value, input.id);
    });
    picker.append(label, input);
    body.append(picker, ctx.list(ctx.rows.filter(r => r.kind === "journal" && r.date === ctx.day),
      "所选日期还没有匹配的日记。"));
    return root;
  });
})();
