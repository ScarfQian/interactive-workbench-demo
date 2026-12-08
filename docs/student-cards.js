/* 学生档案卡的个人资料与学籍展示。 */
(() => {
  "use strict";
  const W = window.ProfessorWorkbench;
  const { button, el, empty } = W;
  const profileFields = {
    "学号": "Student ID",
    "年级": "年级",
    "学籍状态": "学籍状态",
    "入学时间": "Enrollment",
    "预计毕业时间": "Expected Graduation",
    "毕业时间": "Graduation Date",
    "生日": "Birthday",
    "邮箱": "Email",
    "研究方向": "Research Area",
    "联系方式": "Contact"
  };
  const linkField = "关联学生编号";
  const outputRoles = ["papers", "awards", "ip", "grants"];
  const statuses = ["在读", "已毕业"];
  const formattedDate = value => (value || "").replace(/-/g, ".");

  function initials(name) {
    const words = name.trim().split(/\s+/u);
    if (/^\p{Script=Han}/u.test(words[0])) return Array.from(words[0])[0];
    if (words.length > 1) return words.slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase();
    return Array.from(name).slice(0, 2).join("").toUpperCase();
  }

  function yearLabel(fields, today) {
    if (fields["年级"]) return /^\d+$/u.test(fields["年级"]) ? fields["年级"] + "年级" : fields["年级"];
    const enrollment = fields["入学时间"];
    if (!enrollment || fields["学籍状态"] === "已毕业") return "";
    function academicYear(value) {
      const [year, month] = value.split("-").map(Number);
      return month < 9 ? year - 1 : year;
    }
    const number = academicYear(today) - academicYear(enrollment) + 1;
    return number > 0 ? ("一二三四五六七八九十"[number - 1] || number) + "年级" : "";
  }

  function avatar(profile) {
    const frame = el("div", "student-avatar");
    frame.setAttribute("aria-hidden", "true");
    const lettering = el("span", "", initials(profile.title));
    frame.append(lettering);
    if (profile.hasAvatar) {
      const img = el("img");
      img.alt = "";
      img.src = "/api/records/" + encodeURIComponent(profile.id) + "/avatar?v=" + profile.revision;
      img.addEventListener("error", () => img.remove(), { once: true });
      frame.append(img);
    }
    return frame;
  }

  async function encodeAvatar(file) {
    if (file.size > 12 * 1024 * 1024) throw new Error("请选择 12 MiB 以内的头像图片。");
    if (file.type && !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      throw new Error("请选 PNG、JPG 或 WebP 图片。");
    }
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error("无法读取这张图片。请选一张 PNG、JPG 或 WebP 图片。");
    }
    try {
      const canvas = document.createElement("canvas");
      const height = Math.min(bitmap.width, bitmap.height);
      canvas.width = canvas.height = Math.min(height, 416);
      canvas.getContext("2d").drawImage(bitmap, (bitmap.width - height) / 2, (bitmap.height - height) / 2,
        height, height, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/png").split(",")[1];
    } finally {
      bitmap.close();
    }
  }

  function profileData(profile) {
    const fields = profile.fields;
    const enrollment = formattedDate(fields["入学时间"]);
    const graduation = formattedDate(fields["毕业时间"] || fields["预计毕业时间"]);
    const range = enrollment && graduation ? enrollment + " – " + graduation : enrollment || graduation;
    const data = el("dl", "student-facts");
    for (const [label, value] of [
      ["Student ID", fields["学号"]], ["Enrollment – Graduation", range],
      ["Birthday", formattedDate(fields["生日"])], ["Email", fields["邮箱"]],
      ["Research Area", fields["研究方向"]], ["Contact", fields["联系方式"]]
    ]) {
      const pair = el("div", "student-fact");
      pair.append(el("dt", "", label), el("dd", "", value || "—"));
      data.append(pair);
    }
    return data;
  }

  function card(profile, ctx) {
    const { fields, title, id } = profile;
    const root = el("article", "student-card");
    root.dataset.studentId = id;
    const head = el("header", "student-card-head");
    const who = el("div", "student-identity");
    const name = el("h3", "student-name", title);
    name.id = "student-title-" + id;
    root.setAttribute("aria-labelledby", name.id);
    const tags = el("div", "student-tags");
    const grade = yearLabel(fields, ctx.today);
    for (const tag of [fields["培养类型"], grade]) {
      if (tag) tags.append(el("span", "student-tag", tag));
    }
    who.append(name, tags);
    const status = fields["学籍状态"] === "已毕业" ? "已毕业" : "在读";
    const controls = el("div", "student-card-controls");
    const edit = button("Edit", () => ctx.edit(id), "student-edit", "编辑学生 " + title);
    edit.id = "student-edit-" + id;
    const indicator = el("span", "student-status", status);
    indicator.dataset.state = status;
    controls.append(indicator, edit);
    head.append(avatar(profile), who, controls);
    root.append(head, profileData(profile));
    return root;
  }

  function render(ctx) {
    if (!ctx.roster) return empty("正在读取学生档案…");
    const words = ctx.query.normalize("NFKC").trim().toLowerCase().split(/\s+/u).filter(Boolean);
    const students = ctx.roster.students.filter(profile => {
      const haystack = [profile.title, profile.date, ...Object.values(profile.fields)].join(" ").normalize("NFKC").toLowerCase();
      return words.every(word => haystack.includes(word));
    });
    if (!students.length) return empty(words.length ? "没有符合搜索条件的学生。" : "选 Add Student 建立第一份学生档案。");
    const grid = el("div", "student-card-grid");
    for (const profile of students) grid.append(card(profile, ctx));
    return grid;
  }
  W.studentCards = { profileFields, linkField, outputRoles, statuses, encodeAvatar, render };
})();
