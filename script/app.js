(() => {
    "use strict";

    const STORAGE_KEY = "capyboard-settings-v1";
    const DEFAULTS = {
        start: "",
        end: "",
        sound: false,
        notice: "Bei Fragen bitte die Hand heben.",
        rules: ["Handys bitte ausschalten und weglegen.", "Während der Prüfung wird nicht gesprochen."],
        announcements: [],
        schedules: []
    };
    const $ = (selector) => document.querySelector(selector);
    const elements = {
        clockHours: $("#clock-hours"),
        clockSeconds: $("#clock-seconds"),
        dateLine: $("#date-line"),
        countdownCard: $("#countdown-card"),
        countdownTime: $("#countdown-time"),
        countdownDetail: $("#countdown-detail"),
        progressCopy: $("#progress-copy"),
        progressFill: $("#progress-fill"),
        progressTrack: $("#progress-track"),
        noticeCopy: $("#notice-copy"),
        rulesList: $("#rules-list"),
        announcementList: $("#announcement-list"),
        settingsDialog: $("#settings-dialog"),
        settingsForm: $("#settings-form"),
        saveStatus: $("#save-status"),
        toast: $("#toast"),
        startInput: $("#start-time"),
        endInput: $("#end-time"),
        soundInput: $("#sound-enabled"),
        noticeInput: $("#notice-input"),
        rulesEditor: $("#rules-editor"),
        announcementsEditor: $("#announcements-editor"),
        scheduleName: $("#schedule-name"),
        scheduleSelect: $("#schedule-select")
    };
    let state = loadState();
    let toastTimer;
    let lastSoundMinute = null;
    let audioContext;

    function loadState() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (!saved) return structuredClone(DEFAULTS);
            const parsed = JSON.parse(saved);
            delete parsed.checkedRules;
            return {
                ...structuredClone(DEFAULTS),
                ...parsed,
                rules: Array.isArray(parsed.rules) ? parsed.rules.filter((item) => typeof item === "string") : DEFAULTS.rules,
                announcements: Array.isArray(parsed.announcements) ? parsed.announcements.filter((item) => typeof item === "string") : DEFAULTS.announcements,
                schedules: Array.isArray(parsed.schedules) ? parsed.schedules.filter((item) => item && typeof item.name === "string") : []
            };
        } catch (error) {
            console.error("CapyBoard-Einstellungen konnten nicht gelesen werden.", error);
            window.addEventListener("DOMContentLoaded", () => showToast("Gespeicherte Einstellungen konnten nicht gelesen werden."));
            return structuredClone(DEFAULTS);
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            elements.saveStatus.textContent = "Änderungen gespeichert.";
            return true;
        } catch (error) {
            console.error("CapyBoard-Einstellungen konnten nicht gespeichert werden.", error);
            elements.saveStatus.textContent = "Speichern fehlgeschlagen. Prüft den Speicherplatz oder die Browser-Einstellungen.";
            showToast("Einstellungen konnten nicht gespeichert werden.");
            return false;
        }
    }

    function showToast(message) {
        elements.toast.textContent = message;
        elements.toast.hidden = false;
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => { elements.toast.hidden = true; }, 4000);
    }

    function escapeDate(date) {
        const pad = (value) => String(value).padStart(2, "0");
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    function renderClock(now) {
        elements.clockHours.textContent = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
        elements.dateLine.textContent = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
    }

    function renderCountdown(now) {
        const start = state.start ? new Date(state.start).getTime() : NaN;
        const end = state.end ? new Date(state.end).getTime() : NaN;
        const valid = Number.isFinite(start) && Number.isFinite(end) && end > start;
        elements.countdownCard.classList.remove("warning", "urgent", "finished");
        if (!valid) {
            elements.countdownTime.textContent = "Noch nicht gestartet";
            elements.countdownDetail.textContent = state.start || state.end ? "Bitte eine gültige Start- und Endzeit festlegen." : "Prüfungszeiten in den Einstellungen festlegen";
            elements.progressCopy.textContent = "Noch keine Prüfungszeit";
            setProgress(0);
            return;
        }

        const remaining = end - now.getTime();
        const total = end - start;
        const elapsed = Math.max(0, Math.min(total, now.getTime() - start));
        const progress = (elapsed / total) * 100;
        setProgress(progress);

        if (remaining <= 0) {
            elements.countdownCard.classList.add("finished");
            elements.countdownTime.textContent = "Prüfungszeit beendet";
            elements.countdownDetail.textContent = `Ende war um ${new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date(end))} Uhr`;
            elements.progressCopy.textContent = "100 % abgeschlossen";
            return;
        }
        if (now.getTime() < start) {
            const startText = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date(start));
            elements.countdownTime.textContent = "Noch nicht gestartet";
            elements.countdownDetail.textContent = `Die Prüfung beginnt um ${startText} Uhr`;
            elements.progressCopy.textContent = "Startet zur angegebenen Zeit";
            return;
        }

        const seconds = Math.ceil(remaining / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        elements.countdownTime.textContent = `Noch ${minutes} min`;
        elements.countdownDetail.textContent = `Ende um ${new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date(end))} Uhr`;
        elements.progressCopy.textContent = `${Math.floor(progress)} % geschafft`;
        if (remaining <= 5 * 60 * 1000) {
            elements.countdownCard.classList.add("urgent");
            playFinalMinuteCue(minutes);
        } else if (remaining <= 10 * 60 * 1000) {
            elements.countdownCard.classList.add("warning");
        }
    }

    function setProgress(value) {
        const clamped = Math.max(0, Math.min(100, value));
        elements.progressFill.style.width = `${clamped}%`;
        elements.progressTrack.setAttribute("aria-valuenow", String(Math.round(clamped)));
    }

    function playFinalMinuteCue(minutes) {
        if (!state.sound || minutes === lastSoundMinute) return;
        lastSoundMinute = minutes;
        try {
            if (!primeAudio()) return;
            const oscillator = audioContext.createOscillator();
            const gain = audioContext.createGain();
            oscillator.type = "sine";
            oscillator.frequency.value = 660;
            gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.055, audioContext.currentTime + 0.035);
            gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.38);
            oscillator.connect(gain);
            gain.connect(audioContext.destination);
            oscillator.start();
            oscillator.stop(audioContext.currentTime + 0.4);
        } catch (error) {
            console.error("Der akustische Hinweis konnte nicht abgespielt werden.", error);
            showToast("Der akustische Hinweis ist in diesem Browser nicht verfügbar.");
        }
    }

    function primeAudio() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return false;
            audioContext ||= new AudioContextClass();
            if (audioContext.state === "suspended") {
                audioContext.resume().catch((error) => {
                    console.error("Der akustische Hinweis konnte nicht aktiviert werden.", error);
                    showToast("Der akustische Hinweis ist in diesem Browser nicht verfügbar.");
                });
            }
            return true;
        } catch (error) {
            console.error("Der akustische Hinweis konnte nicht aktiviert werden.", error);
            showToast("Der akustische Hinweis ist in diesem Browser nicht verfügbar.");
            return false;
        }
    }

    function renderBoard() {
        elements.noticeCopy.textContent = state.notice.trim() || "Noch kein Hinweis hinterlegt.";
        elements.noticeCopy.classList.toggle("empty-copy", !state.notice.trim());
        elements.rulesList.replaceChildren();
        if (!state.rules.length) addEmptyState(elements.rulesList, "Noch keine Regeln hinterlegt.");
        state.rules.forEach((rule) => {
            const item = document.createElement("li");
            item.className = "rule-item";
            item.textContent = rule;
            item.style = "white-space: normal; overflow-wrap: break-word;";
            elements.rulesList.append(item);
        });
        elements.announcementList.replaceChildren();
        const announcements = state.announcements.filter((item) => item.trim());

        if (!announcements.length) {
            addEmptyState(elements.announcementList, "Zurzeit keine Ankündigungen.");
        }

        announcements.forEach((announcement) => {
            const item = document.createElement("li");
            item.className = "announcement-item";
            item.textContent = announcement;
            item.style = "white-space: normal; overflow-wrap: break-word;";
            elements.announcementList.append(item);
        });
    }

    function addEmptyState(list, text) {
        const item = document.createElement("li");
        item.className = "empty-copy";
        item.textContent = text;
        list.append(item);
    }

    function makeEditableRow(value, label, onRemove) {
        var generatedId = Math.floor(1e9 + Math.random() * 9e9); // same like Math.floor(1000000000 + Math.random() * 9000000000);
        const row = document.createElement("div");
        row.className = "editable-item";
        const input = document.createElement("input");
        input.type = "text";
        input.id = generatedId
        input.maxLength = 180;
        input.value = value;
        input.setAttribute("aria-label", label);
        const remove = document.createElement("button");
        remove.className = "icon-button";
        remove.type = "button";
        remove.setAttribute("aria-label", `${label} entfernen`);
        remove.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg>';
        remove.addEventListener("click", onRemove);
        row.append(input, remove);
        return row;
    }

    function renderSettings() {
        elements.startInput.value = state.start;
        elements.endInput.value = state.end;
        elements.soundInput.checked = state.sound;
        elements.noticeInput.value = state.notice;
        elements.rulesEditor.replaceChildren();
        state.rules.forEach((rule, index) => {
            elements.rulesEditor.append(makeEditableRow(rule, `Regel ${index + 1}`, () => {
                state.rules.splice(index, 1);
                renderSettings();
                renderBoard();
                saveState();
            }));
        });
        elements.announcementsEditor.replaceChildren();
        state.announcements.forEach((announcement, index) => {
            elements.announcementsEditor.append(makeEditableRow(announcement, `Ankündigung ${index + 1}`, () => {
                state.announcements.splice(index, 1);
                renderSettings();
                renderBoard();
                saveState();
            }));
        });
        renderSchedules();
    }

    function renderSchedules() {
        const current = elements.scheduleSelect.value;
        elements.scheduleSelect.replaceChildren(new Option("Zeitplan auswählen …", ""));
        state.schedules.forEach((schedule, index) => elements.scheduleSelect.add(new Option(schedule.name, String(index))));
        if (current && Number(current) < state.schedules.length) elements.scheduleSelect.value = current;
    }

    function readSettingsForm() {
        state.start = elements.startInput.value;
        state.end = elements.endInput.value;
        state.sound = elements.soundInput.checked;
        state.notice = elements.noticeInput.value;
        state.rules = [...elements.rulesEditor.querySelectorAll("input")].map((input) => input.value.trim()).filter(Boolean);
        state.announcements = [...elements.announcementsEditor.querySelectorAll("input")].map((input) => input.value.trim()).filter(Boolean);
        saveState();
        renderBoard();
        renderCountdown(new Date());
    }

    function tick() {
        const now = new Date();
        renderClock(now);
        renderCountdown(now);
        window.setTimeout(tick, 1000 - now.getMilliseconds());
    }

    $("#settings-open").addEventListener("click", () => {
        renderSettings();
        elements.saveStatus.textContent = "";
        if (state.sound) primeAudio();
        elements.settingsDialog.showModal();
    });
    $("#settings-close-icon").addEventListener("click", () => elements.settingsDialog.close());
    $("#settings-cancel").addEventListener("click", () => elements.settingsDialog.close());
    elements.settingsForm.addEventListener("submit", (event) => {
        event.preventDefault();
        readSettingsForm();
        elements.settingsDialog.close();
    });
    elements.settingsDialog.addEventListener("click", (event) => {
        if (event.target === elements.settingsDialog) elements.settingsDialog.close();
    });
    elements.settingsForm.addEventListener("input", (event) => {
        if (event.target.matches("input, textarea")) readSettingsForm();
        if (event.target === elements.soundInput && elements.soundInput.checked) primeAudio();
    });

    $("#rule-add").addEventListener("click", () => {
        state.rules.push("");
        renderSettings();
        const inputs = elements.rulesEditor.querySelectorAll("input");
        inputs[inputs.length - 1].focus();
    });
    $("#announcement-add").addEventListener("click", () => {
        state.announcements.push("");
        renderSettings();
        const inputs = elements.announcementsEditor.querySelectorAll("input");
        inputs[inputs.length - 1].focus();
    });
    $("#schedule-save").addEventListener("click", () => {
        readSettingsForm();
        const name = elements.scheduleName.value.trim();
        if (!name) {
            showToast("Bitte einen Namen für den Zeitplan eingeben.");
            elements.scheduleName.focus();
            return;
        }
        if (!state.start || !state.end || new Date(state.end) <= new Date(state.start)) {
            showToast("Bitte gültige Start- und Endzeiten festlegen.");
            return;
        }
        const existing = state.schedules.findIndex((schedule) => schedule.name.toLocaleLowerCase() === name.toLocaleLowerCase());
        const schedule = { name, start: state.start, end: state.end };
        if (existing >= 0) state.schedules[existing] = schedule;
        else state.schedules.push(schedule);
        saveState();
        renderSchedules();
        elements.scheduleSelect.value = String(existing >= 0 ? existing : state.schedules.length - 1);
        elements.scheduleName.value = "";
        showToast(`„${name}“ wurde gespeichert.`);
    });
    $("#schedule-load").addEventListener("click", () => {
        const schedule = state.schedules[Number(elements.scheduleSelect.value)];
        if (!schedule) {
            showToast("Bitte zuerst einen Zeitplan auswählen.");
            return;
        }
        state.start = schedule.start;
        state.end = schedule.end;
        renderSettings();
        saveState();
        renderCountdown(new Date());
        showToast(`„${schedule.name}“ wurde geladen.`);
    });
    $("#schedule-delete").addEventListener("click", () => {
        const index = Number(elements.scheduleSelect.value);
        if (!elements.scheduleSelect.value || !state.schedules[index]) {
            showToast("Bitte zuerst einen Zeitplan auswählen.");
            return;
        }
        state.schedules.splice(index, 1);
        saveState();
        renderSchedules();
        showToast("Zeitplan gelöscht.");
    });
    $("#reset-site-data").addEventListener("click", () => {
        const confirmed = window.confirm("Alle gespeicherten CapyBoard-Daten in diesem Browser löschen und die Seite neu laden?");
        if (!confirmed) return;

        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (error) {
            console.error("CapyBoard-Daten konnten nicht gelöscht werden.", error);
            showToast("CapyBoard-Daten konnten nicht gelöscht werden.");
            return;
        }

        window.location.reload();
    });
    $("#large-display-button").addEventListener("click", (event) => {
        const button = event.currentTarget;
        const enabled = document.body.classList.toggle("large-display");
        button.setAttribute("aria-pressed", String(enabled));
        $("#large-display-label").textContent = enabled ? "Normale Ansicht" : "Großanzeige";
    });
    $("#fullscreen-button").addEventListener("click", async () => {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            }
            else {
                await document.documentElement.requestFullscreen(); 
            }
        } catch (error) {
            console.error("Der Vollbildmodus konnte nicht geändert werden.", error);
            showToast("Vollbild ist in diesem Browser oder Kontext nicht verfügbar.");
        }
    });
    document.addEventListener("fullscreenchange", () => {
        const active = Boolean(document.fullscreenElement);
        $("#fullscreen-button").setAttribute("aria-label", active ? "Vollbild verlassen" : "Vollbild aktivieren");
        $(".fullscreen-label").textContent = active ? "Vollbild verlassen" : "Vollbild";
    });

    renderBoard();
    tick();
})();
