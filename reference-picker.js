window.workspaceReferencePicker = (() => {
  const norm = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  function searchableSelect(select, {label: caption, listId, placeholder = "Choisir ou rechercher…", emptyLabel = "", floating = false, leadingActions = []}) {
      const wrapper = document.createElement("div");
      wrapper.className = "reference-picker";
      const input = document.createElement("input"), list = document.createElement("div");
      input.type = "text";
      input.autocomplete = "off";
      input.placeholder = placeholder;
      input.dataset.searchFor = select.name || select.id || listId;
      input.setAttribute("aria-label", caption);
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-expanded", "false");
      list.id = listId;
      list.className = "reference-options";
      if (floating) list.setAttribute("popover", "manual");
      const choices = document.createElement("div");
      list.append(choices);
      list.setAttribute("role", "listbox");
      list.setAttribute("aria-label", caption);
      if (select.multiple) list.setAttribute("aria-multiselectable", "true");
      input.setAttribute("aria-controls", list.id);
      select.before(wrapper);
      wrapper.append(input, select, list);
      select.classList.add("reference-source");
      select.tabIndex = -1;
      select.setAttribute("aria-hidden", "true");
      let open = false,
        query = "",
        active = -1,
        touchStart = null,
        touchChosenAt = 0;
      list.addEventListener(
        "click",
        (event) => {
          if (
            (event.detail !== 0 ||
              event.pointerType === "touch" ||
              event.pointerType === "pen") &&
            Date.now() - touchChosenAt < 700
          ) {
            event.preventDefault();
            event.stopPropagation();
          }
        },
        true,
      );
      const label = () =>
        [...select.selectedOptions]
          .filter((o) => o.value)
          .map((o) => o.textContent)
          .join(" ; ") || emptyLabel;
      const position = () => {
        if (!floating || !open) return;
        const rect = input.getBoundingClientRect(), viewport = window.visualViewport;
        const top = viewport?.offsetTop || 0, bottom = top + (viewport?.height || innerHeight);
        const width = Math.min(Math.max(rect.width, 220), innerWidth - 16);
        const below = bottom - rect.bottom >= Math.min(230, rect.top - top);
        Object.assign(list.style, {
          position: "fixed", inset: "auto", margin: "0",
          width: width + "px", maxWidth: width + "px",
          left: Math.max(8, Math.min(rect.left, innerWidth - width - 8)) + "px",
          maxHeight: Math.max(50, Math.min(230, below ? bottom - rect.bottom - 8 : rect.top - top - 8)) + "px",
        });
        list.style.top = (below ? rect.bottom : Math.max(top + 4, rect.top - list.getBoundingClientRect().height)) + "px";
      };
      if (floating) {
        document.addEventListener("scroll", position, true);
        window.addEventListener("resize", position);
        window.visualViewport?.addEventListener("resize", position);
      }
      const close = () => {
        if (floating && list.hidePopover && list.matches(":popover-open")) list.hidePopover();
        open = false;
        query = "";
        active = -1;
        input.value = label();
        list.hidden = true;
        input.setAttribute("aria-expanded", "false");
        input.removeAttribute("aria-activedescendant");
      };
      const draw = () => {
        const options = [...select.options].filter(
          (o) =>
            !o.disabled && !o.hidden &&
            (!query || norm(o.textContent + " " + (o.dataset.search || "")).includes(norm(query))),
        );
        options.unshift(...leadingActions.map(action => ({ textContent: action.label, action })));
        choices.replaceChildren();
        for (const [i, option] of options.entries()) {
          const item = document.createElement("div");
          item.id = list.id + "-" + i;
          item.setAttribute("role", "option");
          item.setAttribute("aria-selected", String(!!option.selected));
          item.textContent =
            (select.multiple && !option.action ? (option.selected ? "☑ " : "☐ ") : "") +
            option.textContent;
          if (i === active) {
            item.classList.add("active");
            input.setAttribute("aria-activedescendant", item.id);
          }
          const choose = () => {
            if (option.action) {
              close();
              option.action.choose();
              return;
            }
            if (select.multiple) {
              if (!option.value) {
                for (const o of select.options) o.selected = false;
              } else {
                option.selected = !option.selected;
                const blank = select.querySelector('option[value=""]');
                if (blank) blank.selected = false;
              }
            } else select.value = option.value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
            if (select.multiple) {
              query = "";
              input.value = "";
              draw();
            } else close();
          };
          item.onpointerdown = (event) => {
            event.preventDefault();
            if (event.pointerType === "touch" || event.pointerType === "pen")
              touchStart = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                moved: false,
              };
          };
          item.onpointermove = (event) => {
            if (
              touchStart &&
              Math.hypot(
                event.clientX - touchStart.x,
                event.clientY - touchStart.y,
              ) > 10
            )
              touchStart.moved = true;
          };
          item.onpointercancel = () => {
            touchStart = null;
          };
          item.onpointerup = (event) => {
            if (!touchStart || touchStart.id !== event.pointerId) return;
            const tap =
              !touchStart.moved &&
              Math.hypot(
                event.clientX - touchStart.x,
                event.clientY - touchStart.y,
              ) <= 10;
            touchStart = null;
            if (tap) {
              // Actions may move focus and layout; run once on the native click.
              if (option.action) return;
              event.preventDefault();
              touchChosenAt = Date.now();
              choose();
            }
          };
          item.onclick = (event) => {
            event.preventDefault();
            choose();
          };
          choices.append(item);
        }
        if (!options.length) {
          const empty = document.createElement("div");
          empty.className = "muted";
          empty.setAttribute("role", "status");
          empty.textContent = "Aucun résultat";
          choices.append(empty);
        }
        wrapper.dispatchEvent(new CustomEvent("pickerdraw", {detail:list}));
        list.hidden = !open;
        if (floating && open) {
          if (list.showPopover && !list.matches(":popover-open")) list.showPopover();
          position();
        }
        input.setAttribute("aria-expanded", String(open));
        if (active < 0) input.removeAttribute("aria-activedescendant");
      };
      input.onfocus = () => {
        open = true;
        query = "";
        active = -1;
        draw();
        input.select();
      };
      input.onclick = () => {
        if (!open) {
          open = true;
          draw();
          input.select();
        }
      };
      input.oninput = () => {
        query = input.value;
        open = true;
        active = -1;
        draw();
      };
      input.onkeydown = (e) => {
        if (["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(e.key)) {
          if (e.key === "Escape" && !open) return;
          e.preventDefault();
          e.stopPropagation();
          if (e.key === "Escape") {
            close();
            return;
          }
          if (e.key === "Enter") {
            if (open) {
              const items = list.querySelectorAll('[role="option"]');
              items[active < 0 ? 0 : active]?.click();
            }
            return;
          }
          open = true;
          const count = list.querySelectorAll('[role="option"]').length;
          active = count
            ? Math.max(
                0,
                Math.min(count - 1, active + (e.key === "ArrowDown" ? 1 : -1)),
              )
            : -1;
          draw();
          list.querySelector(".active")?.scrollIntoView({ block: "nearest" });
        }
      };
      wrapper.addEventListener("focusout", (e) => {
        if (!touchStart && !wrapper.contains(e.relatedTarget)) close();
      });
      select.addEventListener("change", () => {
        input.value = label();
        if (open) draw();
      });
      wrapper.addEventListener("pickerclose", close);
      const observer = new MutationObserver(() => {
        if (open) draw();
        else input.value = label();
      });
      observer.observe(select, { childList: true });
      close();
      return observer;
  }

  return { searchableSelect };
})();
