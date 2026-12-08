(() => {
  "use strict";
  const W = window.ProfessorWorkbench;
  const { api, get, el, button, segments, kinds, studentFields, topicField, topicNames } = W;
  const { profileFields, linkField, outputRoles, statuses, encodeAvatar } = W.studentCards;
  const sourceKeys = { label: "来源名称", location: "来源位置", version: "来源版本", part: "来源部分" };
  function option(value, label) {
    const node = el("option", "", label);
    node.value = value;
    return node;
  }
  function textField(label, id, value) {
    const wrapper = el("div", "field");
    const caption = el("label", "", label);
    const input = el("input");
    caption.htmlFor = input.id = id;
    input.value = value ?? "";
    wrapper.append(caption, input);
    return { wrapper, input };
  }

  W.makeEditor = function makeEditor({ roles, recordType, changed, deleted }) {
    const dialog = get("editor");
    const confirm = get("delete-dialog");
    const form = get("record-form");
    const kindInput = get("record-kind");
    const kindChoices = segments("选择记录类型", "form-kind-picker");
    kindChoices.id = "record-kind-choices";
    kindInput.after(kindChoices);
    kindInput.classList.add("native-kind");
    kindInput.tabIndex = -1;
    kindInput.setAttribute("aria-hidden", "true");
    kindInput.labels[0].addEventListener("click", event => {
      event.preventDefault();
      kindChoices.querySelector('button[aria-pressed="true"]:not(:disabled)')?.focus();
    });
    const roleInput = get("record-role");
    const sources = new Map();
    const extras = new Map();
    let original = null;
    let openedId = null;
    let draftFields = new Map();
    const draftTopics = new Map();
    let displayedRole = "";
    let ticket = 0;
    let writing = false;
    let previousRole = "";
    let focusMonday = "";

    for (const [key, label] of Object.entries(sourceKeys)) {
      const { wrapper, input } = textField(label, "source-" + key, "");
      sources.set(key, input);
      get("source-inputs").append(wrapper);
    }
    function errorText(message, reload = false) {
      get("editor-error").textContent = message;
      get("editor-error").hidden = !message;
      get("latest").hidden = !reload;
    }
    function setWriting(value) {
      writing = value;
      get("record-controls").disabled = value;
      for (const id of ["save-record", "delete-record", "cancel-edit", "close-editor", "confirm-delete", "keep-record", "latest"]) {
        get(id).disabled = value;
      }
    }
    function fillChoices(kind, role) {
      kindInput.replaceChildren();
      kindChoices.replaceChildren();
      for (const [key, def] of Object.entries(kinds)) {
        if (key === "student" && !roles().has("students")) continue;
        kindInput.append(option(key, def.label));
        const choice = button(def.label, () => {
          if (kindInput.disabled || kindInput.value === key) return;
          kindInput.value = key;
          kindInput.dispatchEvent(new Event("change", { bubbles: true }));
        });
        choice.dataset.kind = key;
        kindChoices.append(choice);
      }
      roleInput.replaceChildren(option("", "个人"));
      for (const entry of roles().values()) roleInput.append(option(entry.id, entry.label));
      kindInput.value = kind;
      roleInput.value = role;
      previousRole = role;
    }
    function configureTopic(role) {
      const box = get("topic-field");
      const names = topicNames(role);
      const value = draftTopics.get(displayedRole) || "";
      const stored = original?.role === displayedRole && Object.hasOwn(original.fields || {}, topicField);
      box.replaceChildren();
      box.hidden = !names.length && !stored && !role?.extraFields?.includes(topicField);
      if (box.hidden) return;

      const label = el("label", "", topicField);
      // 旧自填值仍能原样修改，当前角色的分类表可作为填写建议。
      const freeText = !names.length || (value && !names.includes(value));
      const input = el(freeText ? "input" : "select");
      label.htmlFor = input.id = "record-topic";
      box.append(label, input);
      if (!freeText) {
        input.append(option("", "未分类"), ...names.map(name => option(name, name)));
      } else if (names.length) {
        const list = el("datalist");
        list.id = "record-topic-options";
        list.append(...names.map(name => option(name, name)));
        input.setAttribute("list", list.id);
        box.append(list);
      }
      input.value = value;
      extras.set(topicField, input);
    }
    function configure() {
      for (const [name, input] of extras) {
        if (name === topicField) draftTopics.set(displayedRole, input.value);
        else draftFields.set(name, input.value);
      }
      const kind = kindInput.value;
      if (kind === "student") roleInput.value = "students";
      const priorRole = displayedRole;
      displayedRole = roleInput.value;
      const role = roles().get(displayedRole);
      const def = recordType(kind, displayedRole);
      roleInput.disabled = kind === "student";
      kindInput.disabled = !!original;
      for (const option of kindInput.options) {
        const type = option.value;
        const choice = kindChoices.children[option.index];
        const label = recordType(type, roleInput.value).label;
        choice.textContent = label;
        option.textContent = label;
        choice.setAttribute("aria-pressed", String(type === kind));
        choice.disabled = kindInput.disabled;
      }
      get("title-label").textContent = def.title;
      get("date-label").textContent = def.date;
      get("body-label").textContent = kind === "journal" ? "日记正文" : "详细内容";
      const hasWorkflow = kind !== "student" && kind !== "journal";
      get("status-field").hidden = !hasWorkflow;
      const status = get("record-status");
      const conference = displayedRole === "conference_organizing";
      status.readOnly = conference;
      if (!original && conference) status.value = "待举办";
      else if (!original && priorRole === "conference_organizing") status.value = "";
      get("next-field").hidden = !hasWorkflow;
      get("focus-field").hidden = kind !== "task";
      get("student-avatar-field").hidden = kind !== "student";
      get("editor-title").textContent = (original ? "编辑" : "新增") + def.label;
      const names = new Set(kind === "student" ? [...studentFields, ...Object.keys(profileFields)] : []);
      if (kind === "event") {
        names.add("开始时间");
        names.add("地点");
      }
      for (const name of role?.extraFields || []) {
        if (name === topicField) continue;
        if (kind === "item" && name === def.title) continue;
        if (name !== "重点周" || kind !== "task") names.add(name);
      }
      extras.clear();
      configureTopic(role);
      const container = get("extra-fields");
      container.replaceChildren();
      for (const name of names) {
        const startTime = kind === "event" && name === "开始时间";
        const location = kind === "event" && name === "地点";
        const id = startTime ? "event-start" : location ? "event-location" : "extra-field-" + extras.size;
        const { wrapper, input } = textField(kind === "student" ? profileFields[name] || name : name, id, draftFields.get(name));
        if (startTime) {
          input.type = "time";
          input.step = "60";
        }
        if (kind === "student" && name === "风险状态") {
          input.setAttribute("list", "student-risks");
          input.pattern = "正常|关注|预警";
          input.title = "可填写正常、关注或预警，尚未判断时留空。";
        }
        if (kind === "student" && name === "学籍状态") {
          const select = el("select");
          select.id = id;
          select.append(...statuses.map(status => option(status, status)));
          select.value = draftFields.get(name) === "已毕业" ? "已毕业" : "在读";
          input.replaceWith(select);
          extras.set(name, select);
          container.append(wrapper);
          continue;
        }
        if (kind === "student" && ["入学时间", "预计毕业时间", "毕业时间"].includes(name)) {
          input.placeholder = "YYYY-MM 或 YYYY-MM-DD";
        }
        if (kind === "student" && name === "生日") input.placeholder = "YYYY-MM-DD 或 MM-DD";
        if (kind === "student" && name === "邮箱") input.type = "email";
        extras.set(name, input);
        container.append(wrapper);
      }
    }
    function populate(record, kind, role, date, initialFields = {}) {
      form.reset();
      original = record;
      openedId = record?.id ?? null;
      displayedRole = "";
      extras.clear();
      draftFields = new Map(Object.entries(record?.fields || initialFields));
      get("student-avatar-reset").hidden = !record?.fields?.["头像编号"];
      draftTopics.clear();
      if (record) draftTopics.set(role, record.fields?.[topicField] || "");
      focusMonday = W.monday(W.key(new Date()));
      get("record-focus").checked = record?.fields?.["重点周"] === focusMonday;
      get("focus-week").textContent = focusMonday + " 至 " + W.shift(focusMonday, 6);
      fillChoices(kind, role);
      setWriting(false);
      get("record-status").value = record?.status ?? "";
      configure();
      get("record-title").value = record?.title ?? "";
      get("record-date").value = date || "";
      get("record-next").value = record?.next ?? "";
      get("record-body").value = record?.body ?? "";
      for (const [key, input] of sources) input.value = record?.source?.[key] ?? "";
      get("source-fields").open = false;
      get("delete-record").hidden = !record;
      get("editor-info").textContent = record ? "修订 " + record.revision + (record.updatedAt ? " · 更新于 " + record.updatedAt : "") : "";
      errorText("");
    }
    function openDialog() {
      if (!dialog.open) dialog.showModal();
    }
    function create(kind, role, date, initialFields) {
      ++ticket;
      populate(null, kind, kind === "student" ? "students" : role, date, initialFields);
      openDialog();
      get("record-title").focus();
    }
    async function edit(id) {
      const current = ++ticket;
      openedId = id;
      if (!dialog.open || !original || original.id !== id) {
        original = null;
        form.reset();
        extras.clear();
        get("topic-field").hidden = true;
        get("extra-fields").replaceChildren();
        get("editor-title").textContent = "读取记录";
        get("editor-info").textContent = "正在读取完整记录…";
        get("delete-record").hidden = true;
      }
      get("record-controls").disabled = true;
      get("save-record").disabled = true;
      errorText("");
      openDialog();
      try {
        const { record } = await api.detail(id);
        if (current !== ticket || !dialog.open) return;
        populate(record, record.kind, record.role, record.date);
        get("record-title").focus();
      } catch (error) {
        if (current !== ticket || !dialog.open) return;
        get("editor-info").textContent = "";
        get("latest").textContent = "重试读取记录";
        errorText(error.message, true);
      }
    }
    function mutationError(error) {
      get("latest").textContent = "载入最新版本";
      if (error.status === 409) {
        errorText(error.message + "。当前填写的内容已保留。载入最新版本会替换表单内容。", true);
      } else {
        errorText(error.message);
      }
    }
    function payload() {
      const sameRole = original && original.role === roleInput.value;
      const fields = Object.assign(Object.create(null), sameRole ? original.fields : {});
      // 服务端逐键合并 fields；改换归属时显式清除原角色的分类。
      if (original && !sameRole && original.fields?.[topicField]) fields[topicField] = "";
      for (const [name, input] of extras) {
        if (input.value || Object.hasOwn(fields, name)) {
          fields[name] = kindInput.value === "event" && name === "开始时间" ? input.value.slice(0, 5) : input.value;
        }
      }
      if (kindInput.value === "task") {
        if (get("record-focus").checked) fields["重点周"] = focusMonday;
        else if (fields["重点周"] === focusMonday) fields["重点周"] = "";
      }
      if (!original && kindInput.value === "item" && outputRoles.includes(roleInput.value) && draftFields.has(linkField)) {
        fields[linkField] = draftFields.get(linkField);
      }
      const source = Object.fromEntries(Array.from(sources, ([key, input]) => [key, input.value]));
      return {
        kind: kindInput.value, role: roleInput.value, title: get("record-title").value.trim(),
        date: get("record-date").value, status: get("status-field").hidden ? original?.status || "" : get("record-status").value,
        next: get("next-field").hidden ? original?.next || "" : get("record-next").value,
        body: get("record-body").value, fields, source
      };
    }
    function patchFor(value) {
      const patch = { revision: original.revision };
      for (const name of ["role", "title", "date", "status", "next", "body"]) {
        if (value[name] !== (original[name] ?? "")) patch[name] = value[name];
      }
      const oldFields = original.fields || {};
      const keys = Object.keys(value.fields);
      if (keys.length !== Object.keys(oldFields).length || keys.some(name => value.fields[name] !== oldFields[name])) {
        patch.fields = value.fields;
      }
      if (Object.keys(sourceKeys).some(key => value.source[key] !== (original.source?.[key] ?? ""))) patch.source = value.source;
      return patch;
    }
    async function save(event) {
      event.preventDefault();
      if (writing) return;
      const value = payload();
      if (!value.title) {
        errorText("请填写" + recordType(value.kind, value.role).title + "。");
        get("record-title").focus();
        return;
      }
      const body = original ? patchFor(value) : value;
      const imageFile = value.kind === "student" ? get("student-avatar-upload").files[0] : null;
      const removeAvatar = value.kind === "student" && get("student-avatar-remove").checked;
      if (original && Object.keys(body).length === 1 && !imageFile && !removeAvatar) {
        dialog.close();
        return;
      }
      setWriting(true);
      errorText("");
      try {
        if (imageFile) body.avatar = await encodeAvatar(imageFile);
        else if (removeAvatar) body.avatar = null;
        if (original) await api.update(original.id, body);
        else await api.create(body);
      } catch (error) {
        setWriting(false);
        mutationError(error);
        return;
      }
      setWriting(false);
      dialog.close();
      await changed("已保存" + recordType(value.kind, value.role).label + "。");
    }
    async function remove() {
      if (writing || !original) return;
      const record = original;
      setWriting(true);
      try {
        const result = await api.remove(record.id, record.revision);
        confirm.close();
        dialog.close();
        deleted(record, result);
      } catch (error) {
        confirm.close();
        setWriting(false);
        mutationError(error);
        return;
      }
      setWriting(false);
      await changed("已删除记录。");
    }

    kindInput.addEventListener("change", () => {
      if (kindInput.value !== "student") roleInput.value = previousRole;
      configure();
    });
    get("student-avatar-upload").addEventListener("change", () => {
      if (get("student-avatar-upload").files.length) get("student-avatar-remove").checked = false;
    });
    get("student-avatar-remove").addEventListener("change", () => {
      if (get("student-avatar-remove").checked) get("student-avatar-upload").value = "";
    });
    roleInput.addEventListener("change", () => { previousRole = roleInput.value; configure(); });
    form.addEventListener("submit", save);
    get("close-editor").addEventListener("click", () => dialog.close());
    get("cancel-edit").addEventListener("click", () => dialog.close());
    get("latest").addEventListener("click", () => edit(openedId));
    get("delete-record").addEventListener("click", () => {
      get("delete-message").textContent = "删除「" + original.title + "」？删除后可在本页撤销。";
      confirm.showModal();
      get("keep-record").focus();
    });
    get("keep-record").addEventListener("click", () => confirm.close());
    get("confirm-delete").addEventListener("click", remove);
    for (const modal of [dialog, confirm]) modal.addEventListener("cancel", event => { if (writing) event.preventDefault(); });
    return { create, edit };
  };

  W.makeArchiveDialog = function makeArchiveDialog({ destination, completed }) {
    const dialog = el("dialog", "confirm-dialog");
    if (typeof dialog.showModal !== "function") return null;
    dialog.id = "archive-dialog";
    const heading = el("h2", "", "确认归档");
    const summary = el("p");
    heading.id = "archive-heading";
    summary.id = "archive-summary";
    summary.setAttribute("role", "status");
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.setAttribute("aria-describedby", summary.id);
    const choices = el("div", "field");
    const label = el("label", "", "归档方式");
    const select = el("select");
    label.htmlFor = select.id = "archive-choice";
    choices.append(label, select);
    const errorNote = el("p", "error-note");
    errorNote.setAttribute("role", "alert");
    const actions = el("div", "confirm-actions");
    const cancel = button("取消", () => dialog.close());
    const retry = button("重新预览", load);
    const confirm = button("确认归档", commit, "primary");
    actions.append(cancel, retry, confirm);
    dialog.append(heading, summary, choices, errorNote, actions);
    document.body.append(dialog);

    let row;
    let preview;
    let ticket = 0;
    let writing = false;
    select.addEventListener("change", () => { confirm.disabled = writing || !select.value; });
    dialog.addEventListener("cancel", event => { if (writing) event.preventDefault(); });

    function failure(message) {
      errorNote.hidden = false;
      errorNote.textContent = message;
      retry.hidden = false;
      retry.focus();
    }
    async function load() {
      const request = ++ticket;
      preview = null;
      confirm.disabled = true;
      if (document.activeElement === retry) cancel.focus();
      choices.hidden = errorNote.hidden = retry.hidden = true;
      summary.textContent = "正在读取「" + row.title + "」的归档预览…";
      try {
        const data = await api.archivePreview(row.id);
        if (request !== ticket || !dialog.open) return;
        if (data.record?.id !== row.id || !Number.isInteger(data.record.revision) || !Array.isArray(data.matches)) {
          throw new Error("工作台服务返回了无效的归档预览。");
        }
        preview = data;
        summary.textContent = "将「" + data.record.title + "」归档至「" + destination(data) + "」，状态设为“" + data.status + "”。";
        if (data.matches.length) {
          select.replaceChildren(option("", "请选择已有档案或单独归档"));
          for (const [index, match] of data.matches.entries()) {
            const details = [match.title, match.date, match.projectNumber, match.id].filter(Boolean).join(" · ");
            select.append(option(String(index), details));
          }
          select.append(option("separate", "单独归档（沿用原记录编号）"));
          choices.hidden = false;
        } else {
          summary.append(" 将沿用原记录编号。");
          confirm.disabled = false;
        }
      } catch (error) {
        if (request !== ticket || !dialog.open) return;
        summary.textContent = "无法预览「" + row.title + "」的归档。";
        failure(error.message);
      }
    }
    async function commit() {
      if (writing || !preview || (preview.matches.length && !select.value)) return;
      const snapshot = preview;
      const confirmation = { revision: snapshot.record.revision, confirmed: true };
      if (snapshot.matches.length) {
        if (select.value === "separate") confirmation.separate = true;
        else {
          const { id, revision } = snapshot.matches[Number(select.value)];
          confirmation.existing = { id, revision };
        }
      }
      writing = cancel.disabled = confirm.disabled = select.disabled = true;
      summary.textContent = "正在归档「" + snapshot.record.title + "」…";
      let result;
      try {
        result = await api.archive(snapshot.record.id, confirmation);
      } catch (error) {
        preview = null;
        choices.hidden = true;
        summary.textContent = "请重新预览「" + snapshot.record.title + "」的归档。";
        writing = cancel.disabled = select.disabled = false;
        failure(error.status === 409 ? "原记录或已有档案已变化，请核对后重新确认。" : error.message);
        return;
      }
      writing = cancel.disabled = select.disabled = false;
      dialog.close();
      completed(result.record, snapshot);
    }
    return record => {
      if (dialog.open) return;
      row = record;
      load();
      dialog.showModal();
      cancel.focus();
    };
  };
})();
