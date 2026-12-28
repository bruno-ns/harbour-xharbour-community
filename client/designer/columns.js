// Columns of the grids in the screen designer: the preview in the drawing, the
// section of the properties panel and the table of all the columns. The rules
// of the code are in src/designer/gridColumns.ts; here only the values of the
// columns (`control.columns`) are edited.
(function () {
  const COLORS = {
    CLR_BLACK: "#000000",
    CLR_BLUE: "#000080",
    CLR_HBLUE: "#0000ff",
    CLR_GREEN: "#008000",
    CLR_HGREEN: "#00ff00",
    CLR_CYAN: "#008080",
    CLR_HCYAN: "#00ffff",
    CLR_RED: "#800000",
    CLR_HRED: "#ff0000",
    CLR_MAGENTA: "#800080",
    CLR_HMAGENTA: "#ff00ff",
    CLR_BROWN: "#808000",
    CLR_HGRAY: "#c0c0c0",
    CLR_GRAY: "#808080",
    CLR_LIGHTGRAY: "#c0c0c0",
    CLR_YELLOW: "#ffff00",
    CLR_WHITE: "#ffffff",
  };
  const DEFAULT_WIDTH = 100;
  const SAMPLE_ROWS = 3;

  /** `CLR_RED` or `RGB( 1, 2, 3 )` as a CSS color; undefined for other code. */
  function cssColor(code) {
    const value = String(code || "").trim();
    const named = COLORS[value.toUpperCase()];
    if (named) return named;
    const rgb = /^n?RGB\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(value);
    if (!rgb) return undefined;
    return "#" + rgb.slice(1).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("");
  }

  /** The color picked in the browser as xHarbour code. */
  function rgbCode(hex) {
    const n = (i) => parseInt(hex.substring(i, i + 2), 16);
    return `RGB( ${n(1)}, ${n(3)}, ${n(5)} )`;
  }

  /**
   * Positions of the other columns with the same width. `widths` has one entry
   * for each column; 0 is a column without a width of its own.
   */
  function sameWidth(widths, n, width) {
    return widths.map((w, i) => (i !== n && w === width ? i : -1)).filter((i) => i >= 0);
  }

  /** Lines `value = text` (or only `text`) as the array of the options. */
  function optionsCode(text) {
    const lines = text.split("\n").map((l) => l.trim()).filter((l) => l);
    if (lines.length === 0) return "";
    const literal = (s) => (/^-?\d+(\.\d+)?$|^\.[TF]\.$/i.test(s) ? s : s.includes("'") ? `"${s}"` : `'${s}'`);
    const items = lines.map((line) => {
      const at = line.indexOf("=");
      if (at < 0) return literal(line);
      return `{ ${literal(line.substring(0, at).trim())}, ${literal(line.substring(at + 1).trim())} }`;
    });
    return `{ ${items.join(", ")} }`;
  }

  /** The lines of an options array written by `optionsCode`, or undefined. */
  function optionsLines(code) {
    const value = String(code || "").trim();
    if (value === "") return "";
    const item = String.raw`(?:'[^']*'|"[^"]*"|-?\d+(?:\.\d+)?|\.[TF]\.)`;
    const entry = String.raw`(?:\{\s*${item}\s*,\s*${item}\s*\}|${item})`;
    if (!new RegExp(String.raw`^\{\s*${entry}(?:\s*,\s*${entry})*\s*\}$`, "i").test(value)) return undefined;
    const bare = (s) => s.replace(/^(['"])(.*)\1$/, "$2");
    const lines = [];
    const re = new RegExp(String.raw`\{\s*(${item})\s*,\s*(${item})\s*\}|(${item})`, "gi");
    const inner = value.substring(1, value.length - 1);
    let found;
    while ((found = re.exec(inner))) lines.push(found[3] !== undefined ? bare(found[3]) : `${bare(found[1])} = ${bare(found[2])}`);
    return lines.join("\n");
  }

  /** `cad_nome` → `Cad nome`. */
  const headerOf = (field) => {
    const text = String(field).replace(/[_.]+/g, " ").trim();
    return text ? text[0].toUpperCase() + text.substring(1) : "";
  };

  const pascal = (text) =>
    String(text)
      .split(/[^A-Za-z0-9]+/)
      .filter((w) => w)
      .map((w) => w[0].toUpperCase() + w.substring(1).toLowerCase())
      .join("");

  window.createGridColumns = function (api) {
    const { el, t, state, commit, render } = api;

    const gridOf = (control) => {
      // the dialog and the non-visual components are not browses
      const component = control && control.className ? api.componentOf(control) : undefined;
      return component && component.grid ? component.grid : undefined;
    };
    const columnsOf = (control) => control.columns || [];
    const byPreview = (grid, preview) => grid.properties.find((p) => p.preview === preview);
    const allByPreview = (grid, preview) => grid.properties.filter((p) => p.preview === preview);
    const plain = (grid, column, preview) => {
      const p = byPreview(grid, preview);
      if (!p) return "";
      const stored = column[p.name] || "";
      return api.isTextKind(p) ? api.displayValue(p, stored) : stored;
    };
    const dataOf = (grid, control) => {
      const wanted = control.props && control.props._data;
      return (grid.data || []).find((d) => d.name === wanted) || (grid.data || [])[0];
    };
    /** The value of the column is its position in the array. */
    const byPosition = (grid, control) => {
      const data = dataOf(grid, control);
      return !!data && data.name === "array";
    };

    /** Names of the clauses of the REDEFINE that the columns write. */
    function ownedClauses(control) {
      const grid = gridOf(control);
      if (!grid || columnsOf(control).length === 0) return new Set();
      const names = (grid.data || []).map((d) => d.clause.split(/\s+/)[0]);
      for (const a of Object.values(grid.arrays || {})) names.push(a.clause);
      for (const p of grid.properties) if (p.gridFlag) names.push(p.gridFlag);
      return new Set(names.map((n) => n.toUpperCase()));
    }

    function select(n) {
      state.column = n;
    }

    function selectedColumn(control) {
      const count = columnsOf(control).length;
      return count === 0 ? -1 : Math.max(0, Math.min(state.column || 0, count - 1));
    }

    function newColumn(grid, control, field, header) {
      const column = {};
      const fieldProperty = byPreview(grid, "field");
      const headerProperty = byPreview(grid, "header");
      const widthProperty = byPreview(grid, "width");
      const position = columnsOf(control).length + 1;
      if (fieldProperty) {
        const value = byPosition(grid, control) ? String(position) : field || "";
        if (value) column[fieldProperty.name] = value;
      }
      if (headerProperty) column[headerProperty.name] = header || headerOf(field || "") || `${t("column")} ${position}`;
      if (widthProperty) column[widthProperty.name] = String(DEFAULT_WIDTH);
      return column;
    }

    function change(control, edit) {
      edit(control.columns || (control.columns = []));
      if (control.columns.length === 0) delete control.columns;
      commit();
      render();
    }

    function add(control) {
      const grid = gridOf(control);
      change(control, (columns) => {
        columns.push(newColumn(grid, control));
        select(columns.length - 1);
      });
    }

    function move(control, from, to) {
      if (to < 0 || to >= columnsOf(control).length || from === to) return;
      change(control, (columns) => {
        columns.splice(to, 0, columns.splice(from, 1)[0]);
        select(to);
      });
    }

    function remove(control, n) {
      change(control, (columns) => {
        columns.splice(n, 1);
        select(Math.max(0, n - 1));
      });
    }

    /** Columns read by the extension from a SQL, a JSON or a list of names. */
    function imported(control, fields) {
      const grid = gridOf(control);
      if (!grid || !fields.length) return;
      const align = byPreview(grid, "align");
      change(control, (columns) => {
        const first = columns.length;
        for (const f of fields) {
          const column = newColumn(grid, control, f.field, f.header);
          if (f.numeric && align) column[align.name] = (align.values || []).find((v) => /RIGHT/i.test(v)) || "";
          columns.push(column);
        }
        select(first);
      });
    }

    /** Fields of the datasets of the screen (tray). */
    function datasetFields() {
      const fields = [];
      for (const item of api.mainDialog().controls) {
        if (item.kind !== "NONVISUAL" || !item.props) continue;
        for (const key of ["KEY", "FIELDS"])
          for (const name of api.listValues(item.props[key])) if (!fields.includes(name)) fields.push(name);
      }
      return fields;
    }

    /** The lists typed in the clauses (FIELDS, HEADERS) as columns. */
    function listClauses(control) {
      const grid = gridOf(control);
      const found = [];
      for (const [key, array] of Object.entries(grid.arrays || {})) {
        const property = grid.properties.find((p) => p.array === key);
        const value = control.props && control.props[array.clause];
        if (property && value) found.push({ property, clause: array.clause, items: api.listValues(value) });
      }
      return found;
    }

    function convertClauses(control) {
      const lists = listClauses(control);
      change(control, (columns) => {
        lists.forEach(({ property, clause, items }) => {
          items.forEach((item, i) => {
            const column = columns[i] || (columns[i] = {});
            if (item !== "NIL") column[property.name] = api.isTextKind(property) ? item.replace(/^(['"])(.*)\1$/, "$2") : item;
          });
          delete control.props[clause];
        });
      });
    }

    // ---------- preview in the drawing ----------

    function sample(grid, column, row) {
      const check = byPreview(grid, "check");
      if (check && column[check.name] === "true") return row === 0 ? "\u2611" : "\u2610";
      const options = byPreview(grid, "options");
      if (options && column[options.name]) {
        const lines = optionsLines(column[options.name]);
        if (lines) {
          const all = lines.split("\n");
          const line = all[row % all.length];
          return line.substring(line.indexOf("=") + 1).trim() + " \u25BE";
        }
        return "\u25BE";
      }
      const picture = plain(grid, column, "picture");
      if (/9{2,}[.,]99/.test(picture) || (byPreview(grid, "total") && column[byPreview(grid, "total").name] === "true"))
        return ["1.234,56", "98,00", "15.000,00"][row];
      if (/^@R/i.test(picture)) return picture.replace(/^@R\s*/i, "").replace(/9/g, "0");
      return ["Abc", "Defgh", "Ij"][row];
    }

    const alignCss = (grid, column) => {
      const value = plain(grid, column, "align").toUpperCase();
      return /RIGHT/.test(value) ? "right" : /CENTER/.test(value) ? "center" : "left";
    };

    /** Draws the header, sample rows and footer of a grid inside its box. */
    function draw(div, control, index) {
      const grid = gridOf(control);
      if (!grid || columnsOf(control).length === 0) return;
      div.classList.add("has-columns");
      // the columns take the place of the name of the class
      div.textContent = "";
      const table = el("div", { class: "gtable" });
      const selected = state.selection.length === 1 && state.selection[0] === index && div.classList.contains("primary");
      const total = byPreview(grid, "total");
      const hasTotal = total && columnsOf(control).some((c) => c[total.name] === "true");
      columnsOf(control).forEach((column, n) => {
        const width = Number(plain(grid, column, "width")) || DEFAULT_WIDTH;
        const hidden = byPreview(grid, "hidden");
        const col = el("div", { class: "gcol" + (selected && n === selectedColumn(control) ? " on" : "") });
        col.dataset.column = String(n);
        col.style.width = width * state.zoom + "px";
        if (hidden && column[hidden.name] === "true") col.classList.add("gone");
        const head = el("div", { class: "ghead", text: plain(grid, column, "header") || plain(grid, column, "field") });
        head.style.textAlign = alignCss(grid, column);
        col.appendChild(head);
        const fore = byPreview(grid, "foreColor");
        const back = byPreview(grid, "backColor");
        const editable = allByPreview(grid, "edit").some((p) => column[p.name]);
        for (let row = 0; row < SAMPLE_ROWS; row++) {
          const cell = el("div", { class: "gcell" + (editable ? " editable" : ""), text: sample(grid, column, row) });
          cell.style.textAlign = alignCss(grid, column);
          const color = fore && cssColor(column[fore.name]);
          const background = back && cssColor(column[back.name]);
          if (color) cell.style.color = color;
          if (background) cell.style.background = background;
          col.appendChild(cell);
        }
        if (hasTotal) {
          const foot = el("div", { class: "gfoot", text: column[total.name] === "true" ? "16.332,56" : "" });
          foot.style.textAlign = alignCss(grid, column);
          col.appendChild(foot);
        }
        col.appendChild(el("div", { class: "gsize" }));
        table.appendChild(col);
      });
      div.appendChild(table);
    }

    /** Drag of a column header: reorder; drag of its edge: width. */
    function startDrag(control, target, event) {
      const cell = target.closest(".gcol");
      if (!cell) return false;
      const grid = gridOf(control);
      const n = Number(cell.dataset.column);
      select(n);
      const resizing = target.classList.contains("gsize");
      if (!resizing && !target.classList.contains("ghead")) return false;
      const widthProperty = byPreview(grid, "width");
      const startX = event.clientX;
      const startWidth = Number(plain(grid, control.columns[n], "width")) || DEFAULT_WIDTH;
      const widths = columnsOf(control).map((c) => (Number(plain(grid, c, "width")) || DEFAULT_WIDTH) * state.zoom);
      let width = startWidth;
      let to = n;
      const own = columnsOf(control).map((c) => Number(plain(grid, c, "width")) || 0);
      const titles = columnsOf(control).map((c) => plain(grid, c, "header") || plain(grid, c, "field"));
      let badge;
      /** Width beside the mouse, and the columns that have the same one. */
      const showWidth = (e) => {
        const same = sameWidth(own, n, width);
        document.querySelectorAll(".ctl.primary .gcol").forEach((col) => col.classList.toggle("same", same.includes(Number(col.dataset.column))));
        if (!badge) badge = document.body.appendChild(el("div", { class: "gwidth" }));
        const names = same.map((i) => `${i + 1}${titles[i] ? ` (${titles[i]})` : ""}`).join(", ");
        badge.textContent = `${width} px` + (names ? ` = ${t("column")} ${names}` : "");
        badge.classList.toggle("match", same.length > 0);
        badge.style.left = e.clientX + 12 + "px";
        badge.style.top = e.clientY + 14 + "px";
      };
      if (resizing) showWidth(event);
      const onMove = (e) => {
        const dx = e.clientX - startX;
        if (resizing) {
          width = Math.max(10, Math.round(startWidth + dx / state.zoom));
          const drawn = document.querySelector(`.ctl.primary .gcol[data-column="${n}"]`);
          if (drawn) drawn.style.width = width * state.zoom + "px";
          showWidth(e);
          return;
        }
        to = n;
        let travelled = 0;
        if (dx > 0) while (to < widths.length - 1 && dx > travelled + widths[to + 1] / 2) travelled += widths[++to];
        else while (to > 0 && -dx > travelled + widths[to - 1] / 2) travelled += widths[--to];
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (badge) badge.remove();
        document.querySelectorAll(".gcol.same").forEach((col) => col.classList.remove("same"));
        if (resizing && width !== startWidth && widthProperty) change(control, (columns) => (columns[n][widthProperty.name] = String(width)));
        else if (!resizing && to !== n) move(control, n, to);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      return true;
    }

    // ---------- properties ----------

    /** Name of a function created for a value: `ValidConta`. */
    function functionName(grid, control, column, property) {
      const field = plain(grid, column, "header") || plain(grid, column, "field") || String(selectedColumn(control) + 1);
      const text = field.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return pascal(property.name) + pascal(text);
    }

    /** The field of a value: the input of its kind, and the helpers (color, options, function). */
    function editor(control, column, p, grid) {
      const stored = column[p.name] || "";
      const value = api.isTextKind(p) ? api.displayValue(p, stored) : stored;
      const set = (v) =>
        change(control, () => {
          if (v === "" || v === false) delete column[p.name];
          else column[p.name] = String(v);
        });
      const onchange = (e) => set(e.target.value.trim());
      if (p.kind === "flag") {
        const input = el("input", { type: "checkbox", onchange: (e) => set(e.target.checked ? "true" : "") });
        input.checked = value === "true" || value === ".T.";
        return input;
      }
      if (p.kind === "choice") {
        const input = el("select", { onchange });
        for (const v of [""].concat(p.values || [])) {
          const option = el("option", { value: v, text: v || t("none") });
          if (v === value) option.selected = true;
          input.appendChild(option);
        }
        return input;
      }
      if (p.preview === "options") {
        const lines = optionsLines(value);
        const input = el("textarea", { rows: "3" });
        input.value = lines === undefined ? value : lines;
        input.placeholder = t("optionsHint");
        input.addEventListener("change", (e) => set(lines === undefined ? e.target.value.trim() : optionsCode(e.target.value)));
        return input;
      }
      const input = el("input", { value, onchange });
      const color = /COLOR$/.test(p.name);
      if (color) {
        const picker = el("input", { type: "color", class: "picker", onchange: (e) => set(rgbCode(e.target.value)) });
        picker.value = cssColor(value) || "#000000";
        return el("div", { class: "with-tool" }, [input, picker]);
      }
      if (p.values && p.values.length) {
        const id = "col-values-" + p.name.replace(/\W/g, "_");
        input.setAttribute("list", id);
        const list = el("datalist", {}, p.values.map((v) => el("option", { value: v })));
        list.id = id;
        return el("div", {}, [input, list]);
      }
      if (p.function) {
        const create = el("button", {
          class: "tool",
          text: "ƒ",
          title: t("createFunction"),
          onclick: () => {
            const name = functionName(grid, control, column, p);
            change(control, () => {
              column[p.name] = p.function.value.split("{name}").join(name);
              column["_fn_" + p.name] = name;
            });
          },
        });
        return el("div", { class: "with-tool" }, [input, create]);
      }
      return input;
    }

    function row(label, input, title) {
      const caption = el("label", { text: label });
      if (title) caption.title = title;
      return el("div", { class: "prop" }, [caption, input]);
    }

    function propertyRows(box, control, grid, column) {
      let group;
      for (const p of grid.properties) {
        if (p.group !== group) {
          group = p.group;
          if (group) box.appendChild(el("h4", { text: group }));
        }
        box.appendChild(row(p.label || p.name, editor(control, column, p, grid), p.description));
      }
    }

    function gridSettings(box, control, grid) {
      const set = (name, value) => {
        control.props = control.props || {};
        if (value === "") delete control.props[name];
        else control.props[name] = value;
        if (Object.keys(control.props).length === 0) delete control.props;
        commit();
        render();
      };
      const choose = (label, name, values) => {
        const current = (control.props && control.props[name]) || values[0].value;
        const input = el("select", { onchange: (e) => set(name, e.target.value) });
        for (const v of values) {
          const option = el("option", { value: v.value, text: v.label });
          if (v.value === current) option.selected = true;
          input.appendChild(option);
        }
        box.appendChild(row(label, input));
      };
      if (grid.data && grid.data.length) {
        choose(t("dataKind"), "_data", grid.data.map((d) => ({ value: d.name, label: d.label || d.name })));
        const source = el("input", { value: (control.props && control.props._source) || "", onchange: (e) => set("_source", e.target.value.trim()) });
        source.placeholder = "aDados";
        box.appendChild(row(t("dataSource"), source));
        if (dataOf(grid, control).declare) {
          const declare = el("input", { type: "checkbox", onchange: (e) => set("_declare", e.target.checked ? "" : "false") });
          declare.checked = !(control.props && control.props._declare === "false");
          box.appendChild(row(t("declareSource"), declare));
        }
      }
      if (grid.styles.length > 1)
        choose(t("codeStyle"), "_style", grid.styles.map((s) => ({ value: s, label: t("style_" + s) })));
    }

    /** Section "Columns" of the properties of a grid. */
    function renderPanel(box, control) {
      const grid = gridOf(control);
      if (!grid) return;
      box.appendChild(el("h3", { text: t("columns") }));
      gridSettings(box, control, grid);
      const list = el("div", { class: "columns" });
      const current = selectedColumn(control);
      columnsOf(control).forEach((column, n) => {
        const name = plain(grid, column, "header") || plain(grid, column, "field") || `${t("column")} ${n + 1}`;
        const button = (text, title, action) =>
          el("button", {
            class: "tool",
            text,
            title,
            onclick: (e) => {
              e.stopPropagation();
              action();
            },
          });
        list.appendChild(
          el("div", { class: "column-row" + (n === current ? " selected" : ""), onclick: () => { select(n); render(); } }, [
            el("span", { text: `${n + 1}. ${name}` }),
            button("↑", t("moveUp"), () => move(control, n, n - 1)),
            button("↓", t("moveDown"), () => move(control, n, n + 1)),
            button("×", t("removeItem"), () => remove(control, n)),
          ]),
        );
      });
      box.appendChild(list);
      const actions = el("div", { class: "column-actions" }, [
        el("button", { text: t("addColumn"), onclick: () => add(control) }),
        el("button", { text: t("editColumns"), onclick: () => { state.columnTable = true; render(); } }),
        el("button", { text: t("importColumns"), title: t("importColumnsHint"), onclick: () => api.post({ type: "importColumns" }) }),
      ]);
      const fields = datasetFields();
      if (fields.length)
        actions.appendChild(el("button", { text: t("datasetColumns"), onclick: () => imported(control, fields.map((f) => ({ field: f }))) }));
      if (listClauses(control).length)
        actions.appendChild(el("button", { text: t("convertColumns"), onclick: () => convertClauses(control) }));
      box.appendChild(actions);
      if (current >= 0) {
        box.appendChild(el("h3", { text: `${t("column")} ${current + 1}` }));
        propertyRows(box, control, grid, control.columns[current]);
        if (control.columns[current]._extra) {
          const extra = el("textarea", { rows: "3" });
          extra.value = control.columns[current]._extra;
          extra.readOnly = true;
          box.appendChild(row(t("handWritten"), extra, t("handWrittenHint")));
        }
      }
    }

    /** All the columns in one table, with the usual values. */
    function renderTable(control) {
      const old = document.getElementById("column-table");
      const scroll = old ? old.firstChild.scrollTop : 0;
      if (old) old.remove();
      const grid = control && gridOf(control);
      if (!state.columnTable || !grid) {
        state.columnTable = false;
        return;
      }
      const main = ["field", "header", "width", "align", "picture", "check", "options", "total"];
      const properties = grid.properties.filter((p) => main.includes(p.preview) || p.preview === "edit");
      const close = () => {
        state.columnTable = false;
        render();
      };
      const table = el("table", {}, [
        el("tr", {}, [el("th", { text: "#" })].concat(properties.map((p) => el("th", { text: p.label || p.name })), [el("th")])),
      ]);
      columnsOf(control).forEach((column, n) => {
        const cells = properties.map((p) => el("td", {}, [editor(control, column, p, grid)]));
        const tools = el("td", {}, [
          el("button", { class: "tool", text: "↑", title: t("moveUp"), onclick: () => move(control, n, n - 1) }),
          el("button", { class: "tool", text: "↓", title: t("moveDown"), onclick: () => move(control, n, n + 1) }),
          el("button", { class: "tool", text: "×", title: t("removeItem"), onclick: () => remove(control, n) }),
          el("button", { class: "tool", text: "…", title: t("moreProperties"), onclick: () => { select(n); close(); } }),
        ]);
        table.appendChild(el("tr", {}, [el("td", { text: String(n + 1) })].concat(cells, [tools])));
      });
      const window_ = el("div", { class: "column-window" }, [
        table,
        el("div", { class: "column-actions" }, [
          el("button", { text: t("addColumn"), onclick: () => add(control) }),
          el("button", { text: t("close"), onclick: close }),
        ]),
      ]);
      const overlay = el("div", { class: "column-overlay" }, [window_]);
      overlay.id = "column-table";
      overlay.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Escape") close();
      });
      document.body.appendChild(overlay);
      window_.scrollTop = scroll;
    }

    return { draw, startDrag, renderPanel, renderTable, imported, ownedClauses, select };
  };
  window.createGridColumns.optionsCode = optionsCode;
  window.createGridColumns.optionsLines = optionsLines;
  window.createGridColumns.sameWidth = sameWidth;
})();
