(() => {
    "use strict";

    const STORAGE_KEY = "capyboard-class-settings-v1";
    const MODULES = [
        { id: "clock", title: "Uhrzeit" },
        { id: "volume", title: "Lautstärkemesser" },
        { id: "wheel", title: "Glücksrad" }
    ];
    const DEFAULT_SETTINGS = { modules: [], moduleOrder: [], wheelEntries: [], wheelPresets: [] };
    const $ = (selector) => document.querySelector(selector);
    const elements = {
        settingsDialog: $("#class-settings-dialog"),
        settingsForm: $("#class-settings-form"),
        moduleGrid: $("#class-modules"),
        toast: $("#class-toast")
    };
    const moduleInstances = new Map();
    const moduleScripts = new Map();
    let renderVersion = 0;
    let toastTimer;
    let activeDrag;
    let settings = loadSettings();

    function showToast(message) {
        elements.toast.textContent = message;
        elements.toast.hidden = false;
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, 4000);
    }

    function loadSettings() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (!saved) return structuredClone(DEFAULT_SETTINGS);
            const parsed = JSON.parse(saved);
            const validIds = new Set(MODULES.map((module) => module.id));
            return {
                modules: Array.isArray(parsed.modules)
                    ? [...new Set(parsed.modules.filter((id) => validIds.has(id)))]
                    : [],
                moduleOrder: Array.isArray(parsed.moduleOrder)
                    ? [...new Set(parsed.moduleOrder.filter((id) => validIds.has(id)))]
                    : [],
                wheelEntries: Array.isArray(parsed.wheelEntries)
                    ? parsed.wheelEntries.filter((entry) => typeof entry === "string")
                    : [],
                wheelPresets: Array.isArray(parsed.wheelPresets)
                    ? parsed.wheelPresets
                        .filter((preset) => preset && typeof preset.name === "string" && Array.isArray(preset.entries))
                        .map((preset) => ({
                            name: preset.name.trim(),
                            entries: preset.entries
                                .filter((entry) => typeof entry === "string")
                                .map((entry) => entry.trim())
                                .filter(Boolean)
                        }))
                        .filter((preset) => preset.name && preset.entries.length >= 2)
                    : []
            };
        } catch (error) {
            console.error("Die Unterrichtseinstellungen konnten nicht gelesen werden.", error);
            window.setTimeout(() => showToast("Gespeicherte Unterrichtseinstellungen konnten nicht gelesen werden."), 0);
            return structuredClone(DEFAULT_SETTINGS);
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
            return true;
        } catch (error) {
            console.error("Die Unterrichtseinstellungen konnten nicht gespeichert werden.", error);
            showToast("Unterrichtseinstellungen konnten nicht gespeichert werden.");
            return false;
        }
    }

    function createModuleCard(id) {
        const card = document.createElement("article");
        card.className = "panel class-module";
        card.dataset.moduleId = id;
        card.setAttribute("aria-label", MODULES.find((module) => module.id === id).title);
        elements.moduleGrid.append(card);
        return card;
    }

    function saveModuleOrder() {
        settings.moduleOrder = [...elements.moduleGrid.querySelectorAll(".class-module")]
            .map((card) => card.dataset.moduleId)
            .filter((id) => settings.modules.includes(id));
        saveSettings();
    }

    function moveCardToPosition(card, clientX, clientY) {
        const cards = [...elements.moduleGrid.querySelectorAll(".class-module")]
            .filter((other) => other !== card);
        if (cards.length === 0) return;

        const target = cards.reduce((nearest, other) => {
            const rect = other.getBoundingClientRect();
            const distance = (rect.left + rect.width / 2 - clientX) ** 2
                + (rect.top + rect.height / 2 - clientY) ** 2;
            return !nearest || distance < nearest.distance ? { card: other, distance } : nearest;
        }, null).card;
        const rect = target.getBoundingClientRect();
        const sameRow = clientY >= rect.top && clientY <= rect.bottom;
        const after = sameRow
            ? clientX > rect.left + rect.width / 2
            : clientY > rect.top + rect.height / 2;
        elements.moduleGrid.insertBefore(card, after ? target.nextSibling : target);
    }

    function finishPointerDrag() {
        if (!activeDrag) return;
        activeDrag.card.classList.remove("is-moving");
        activeDrag = undefined;
        saveModuleOrder();
    }

    document.addEventListener("pointermove", (event) => {
        if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
        event.preventDefault();
        moveCardToPosition(activeDrag.card, event.clientX, event.clientY);
    }, { passive: false });
    document.addEventListener("pointerup", finishPointerDrag);
    document.addEventListener("pointercancel", finishPointerDrag);
    window.addEventListener("blur", finishPointerDrag);

    function moveCardByKeyboard(card, direction) {
        const sibling = direction < 0 ? card.previousElementSibling : card.nextElementSibling;
        if (!sibling?.classList.contains("class-module")) return;

        elements.moduleGrid.insertBefore(card, direction < 0 ? sibling : sibling.nextSibling);
        saveModuleOrder();
        card.querySelector(".class-module-move").focus();
        const position = [...elements.moduleGrid.querySelectorAll(".class-module")].indexOf(card) + 1;
        showToast(`${card.getAttribute("aria-label")} an Position ${position} verschoben.`);
    }

    function addMoveHandle(card, id) {
        const module = MODULES.find((item) => item.id === id);
        const handle = document.createElement("button");
        handle.className = "class-module-move";
        handle.type = "button";
        handle.setAttribute("aria-label", `${module.title} verschieben`);
        handle.title = "Modul verschieben";
        handle.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M8 5h8M8 12h8M8 19h8" />
                <circle cx="4.5" cy="5" r=".7" fill="currentColor" stroke="none" />
                <circle cx="4.5" cy="12" r=".7" fill="currentColor" stroke="none" />
                <circle cx="4.5" cy="19" r=".7" fill="currentColor" stroke="none" />
            </svg>`;
        handle.addEventListener("keydown", (event) => {
            const directions = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
            const direction = directions[event.key];
            if (!direction) return;
            event.preventDefault();
            moveCardByKeyboard(card, direction);
        });

        handle.addEventListener("pointerdown", (event) => {
            if (!event.isPrimary || event.button !== 0 || activeDrag) return;
            event.preventDefault();
            activeDrag = { card, pointerId: event.pointerId };
            card.classList.add("is-moving");
        });
        card.append(handle);
    }

    function renderEmptyState() {
        const empty = document.createElement("article");
        empty.className = "panel class-module-empty";

        const heading = document.createElement("h3");
        heading.className = "section-heading";
        heading.textContent = "Noch keine Module ausgewählt";

        const message = document.createElement("p");
        message.textContent = "Wählt Uhrzeit, Lautstärkemesser oder Glücksrad aus, um eure Übersicht zusammenzustellen.";

        const button = document.createElement("button");
        button.className = "button button-primary";
        button.type = "button";
        button.textContent = "Module auswählen";
        button.addEventListener("click", openSettings);

        empty.append(heading, message, button);
        elements.moduleGrid.append(empty);
    }

    function loadModuleScript(id) {
        const existing = window.CapyBoardModules?.[id];
        if (existing) return Promise.resolve(existing);

        const pending = moduleScripts.get(id);
        if (pending) return pending.promise;

        const script = document.createElement("script");
        script.async = true;
        script.dataset.classModule = id;
        script.src = new URL(`script/class-modules/${id}.js`, document.baseURI).href;

        let resolveLoad;
        let rejectLoad;
        const promise = new Promise((resolve, reject) => {
            resolveLoad = resolve;
            rejectLoad = reject;
        });
        moduleScripts.set(id, {
            script,
            promise,
            cancel: () => rejectLoad(new Error(`Das Modul "${id}" wird nicht mehr benötigt.`))
        });

        script.addEventListener("load", () => {
            if (moduleScripts.get(id)?.script !== script) return;
            const definition = window.CapyBoardModules?.[id];
            if (!definition || typeof definition.mount !== "function") {
                moduleScripts.delete(id);
                script.remove();
                rejectLoad(new Error(`Das Modul "${id}" wurde nicht registriert.`));
                return;
            }
            resolveLoad(definition);
        }, { once: true });

        script.addEventListener("error", () => {
            if (moduleScripts.get(id)?.script === script) moduleScripts.delete(id);
            script.remove();
            rejectLoad(new Error(`Das Modul "${id}" konnte nicht geladen werden.`));
        }, { once: true });

        document.head.append(script);
        return promise;
    }

    function releaseUnselectedModules(selectedIds) {
        for (const module of MODULES) {
            if (selectedIds.has(module.id)) continue;
            const loaded = moduleScripts.get(module.id);
            if (loaded) {
                loaded.script.remove();
                moduleScripts.delete(module.id);
                loaded.cancel();
            }
            if (window.CapyBoardModules) delete window.CapyBoardModules[module.id];
        }
    }

    function clearMountedModules() {
        for (const [id, instance] of moduleInstances) {
            try {
                instance.destroy();
            } catch (error) {
                console.error(`Das Modul "${id}" konnte nicht beendet werden.`, error);
                showToast(`${MODULES.find((module) => module.id === id).title} konnte nicht beendet werden.`);
            }
        }
        moduleInstances.clear();
    }

    async function renderModules() {
        const version = ++renderVersion;
        clearMountedModules();
        elements.moduleGrid.replaceChildren();

        const selectedIds = new Set(settings.modules);
        releaseUnselectedModules(selectedIds);
        if (selectedIds.size === 0) {
            renderEmptyState();
            return;
        }

        const orderedModules = [
            ...settings.moduleOrder.filter((id) => selectedIds.has(id)),
            ...MODULES.map((module) => module.id)
                .filter((id) => selectedIds.has(id) && !settings.moduleOrder.includes(id))
        ];
        for (const id of orderedModules) {
            const module = MODULES.find((item) => item.id === id);
            const card = createModuleCard(module.id);

            try {
                const definition = await loadModuleScript(module.id);
                if (version !== renderVersion || !settings.modules.includes(module.id)) {
                    if (!settings.modules.includes(module.id)) releaseUnselectedModules(new Set(settings.modules));
                    return;
                }

                const destroy = definition.mount(card, {
                    entries: [...settings.wheelEntries],
                    presets: settings.wheelPresets.map((preset) => ({
                        name: preset.name,
                        entries: [...preset.entries]
                    })),
                    onEntriesChange(entries) {
                        settings.wheelEntries = entries;
                        saveSettings();
                    },
                    onPresetsChange(presets) {
                        const previousPresets = settings.wheelPresets;
                        settings.wheelPresets = presets;
                        if (saveSettings()) return true;
                        settings.wheelPresets = previousPresets;
                        return false;
                    }
                });
                moduleInstances.set(module.id, {
                    destroy: typeof destroy === "function" ? destroy : () => {}
                });
                addMoveHandle(card, module.id);
            } catch (error) {
                if (version !== renderVersion) return;
                console.error(`Das Modul "${module.id}" konnte nicht geladen werden.`, error);
                const heading = document.createElement("h3");
                heading.className = "section-heading";
                heading.textContent = module.title;
                const message = document.createElement("p");
                message.className = "module-error";
                message.textContent = "Dieses Modul konnte nicht geladen werden. Bitte ladet die Seite neu.";
                card.append(heading, message);
                addMoveHandle(card, module.id);
                showToast(`${module.title} konnte nicht geladen werden.`);
            }
        }
    }

    function openSettings() {
        for (const input of elements.settingsForm.querySelectorAll('input[name="modules"]')) {
            input.checked = settings.modules.includes(input.value);
        }
        $("#class-cache-clear").hidden = false;
        $("#class-cache-confirm").hidden = true;
        elements.settingsDialog.showModal();
    }

    async function clearCache() {
        const confirmButton = $("#class-cache-confirm-button");
        confirmButton.disabled = true;

        try {
            if ("caches" in window) {
                const cacheNames = await window.caches.keys();
                const appCaches = cacheNames.filter((name) => name.startsWith("capyboard-"));
                await Promise.all(appCaches.map((name) => window.caches.delete(name)));
            }
            localStorage.removeItem(STORAGE_KEY);
            window.location.reload();
        } catch (error) {
            console.error("Der CapyBoard-Cache konnte nicht geleert werden.", error);
            confirmButton.disabled = false;
            showToast("Der CapyBoard-Cache konnte nicht geleert werden.");
        }
    }

    $("#class-settings-open").addEventListener("click", openSettings);
    $("#class-settings-close-icon").addEventListener("click", () => elements.settingsDialog.close());
    $("#class-settings-cancel").addEventListener("click", () => elements.settingsDialog.close());
    $("#class-cache-clear").addEventListener("click", () => {
        $("#class-cache-clear").hidden = true;
        $("#class-cache-confirm").hidden = false;
    });
    $("#class-cache-cancel").addEventListener("click", () => {
        $("#class-cache-confirm").hidden = true;
        $("#class-cache-clear").hidden = false;
    });
    $("#class-cache-confirm-button").addEventListener("click", clearCache);
    $("#class-large-display-button").addEventListener("click", (event) => {
        const button = event.currentTarget;
        const enabled = document.body.classList.toggle("large-display");
        button.setAttribute("aria-pressed", String(enabled));
        $("#class-large-display-label").textContent = enabled ? "Normale Ansicht" : "Großanzeige";
    });
    elements.settingsDialog.addEventListener("click", (event) => {
        if (event.target === elements.settingsDialog) elements.settingsDialog.close();
    });
    elements.settingsForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const selectedModules = [...elements.settingsForm.querySelectorAll('input[name="modules"]:checked')]
            .map((input) => input.value);
        settings.moduleOrder = [
            ...settings.moduleOrder.filter((id) => selectedModules.includes(id)),
            ...selectedModules.filter((id) => !settings.moduleOrder.includes(id))
        ];
        settings.modules = selectedModules;
        saveSettings();
        elements.settingsDialog.close();
        void renderModules();
    });

    $("#class-fullscreen-button").addEventListener("click", async () => {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            } else {
                await document.documentElement.requestFullscreen();
            }
        } catch (error) {
            console.error("Der Vollbildmodus konnte nicht geändert werden.", error);
            showToast("Vollbild ist in diesem Browser nicht verfügbar.");
        }
    });
    document.addEventListener("fullscreenchange", () => {
        const active = Boolean(document.fullscreenElement);
        $("#class-fullscreen-button").setAttribute("aria-label", active ? "Vollbild verlassen" : "Vollbild aktivieren");
        $("#class-fullscreen-button .fullscreen-label").textContent = active ? "Vollbild verlassen" : "Vollbild";
    });
    window.addEventListener("pagehide", clearMountedModules);
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) void renderModules();
    });

    void renderModules();
})();
