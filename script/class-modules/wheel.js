window.CapyBoardModules ||= {};
window.CapyBoardModules.wheel = {
    mount(container, options) {
        const heading = document.createElement("h3");
        heading.className = "section-heading";
        heading.textContent = "Glücksrad";

        const description = document.createElement("p");
        description.className = "module-description";
        description.textContent = "Öffnet die Einstellungen, um Einträge anzupassen und Gruppen zu verwalten.";

        const wheelStage = document.createElement("div");
        wheelStage.className = "class-wheel-stage";

        const pointer = document.createElement("span");
        pointer.className = "class-wheel-pointer";
        pointer.setAttribute("aria-hidden", "true");

        const wheel = document.createElement("canvas");
        wheel.className = "class-wheel";
        wheel.width = 320;
        wheel.height = 320;
        wheel.setAttribute("role", "img");
        wheel.setAttribute("aria-label", "Glücksrad");
        wheelStage.append(pointer, wheel);

        const entriesLabel = document.createElement("label");
        entriesLabel.className = "class-wheel-label";
        entriesLabel.textContent = "Einträge";

        const entriesInput = document.createElement("textarea");
        entriesInput.className = "class-wheel-entries";
        entriesInput.rows = 4;
        entriesInput.placeholder = "Zum Beispiel:\nMia\nNoah\nLina";
        entriesLabel.append(entriesInput);

        const presetsSection = document.createElement("div");
        presetsSection.className = "class-wheel-presets";

        const presetsHeading = document.createElement("p");
        presetsHeading.className = "class-wheel-presets-heading";
        presetsHeading.textContent = "Eintragsgruppen";

        const presetNameLabel = document.createElement("label");
        presetNameLabel.className = "class-wheel-label";
        presetNameLabel.textContent = "Gruppenname";

        const presetNameInput = document.createElement("input");
        presetNameInput.type = "text";
        presetNameInput.className = "class-wheel-preset-name";
        presetNameInput.maxLength = 60;
        presetNameInput.placeholder = "Zum Beispiel: Klasse 8a";
        presetNameLabel.append(presetNameInput);

        const presetSaveButton = document.createElement("button");
        presetSaveButton.className = "button button-quiet";
        presetSaveButton.type = "button";
        presetSaveButton.textContent = "Gruppe speichern";

        const presetSelect = document.createElement("select");
        presetSelect.className = "class-wheel-preset-select";
        presetSelect.setAttribute("aria-label", "Gespeicherte Eintragsgruppen");

        const presetLoadButton = document.createElement("button");
        presetLoadButton.className = "button button-quiet";
        presetLoadButton.type = "button";
        presetLoadButton.textContent = "Laden";
        presetLoadButton.disabled = true;

        const presetDeleteButton = document.createElement("button");
        presetDeleteButton.className = "button button-quiet";
        presetDeleteButton.type = "button";
        presetDeleteButton.textContent = "Löschen";
        presetDeleteButton.disabled = true;

        const presetSaveRow = document.createElement("div");
        presetSaveRow.className = "class-wheel-preset-row";
        presetSaveRow.append(presetNameLabel, presetSaveButton);

        const presetLoadRow = document.createElement("div");
        presetLoadRow.className = "class-wheel-preset-row";
        presetLoadRow.append(presetSelect, presetLoadButton, presetDeleteButton);

        presetsSection.append(presetsHeading, presetSaveRow, presetLoadRow);

        const entriesEditor = document.createElement("details");
        entriesEditor.className = "class-wheel-editor";

        const entriesEditorSummary = document.createElement("summary");
        entriesEditorSummary.textContent = "Einträge und Gruppen verwalten";
        entriesEditor.append(entriesEditorSummary, entriesLabel, presetsSection);

        const status = document.createElement("p");
        status.className = "class-wheel-result";
        status.setAttribute("aria-live", "polite");
        status.textContent = "Fügt mindestens zwei Einträge hinzu, um das Rad zu starten.";

        const spinButton = document.createElement("button");
        spinButton.className = "button button-primary";
        spinButton.type = "button";
        spinButton.textContent = "Drehen";
        spinButton.disabled = true;

        container.append(heading, description, wheelStage, entriesEditor, status, spinButton);

        const context = wheel.getContext("2d");
        const colors = ["#3e4b38", "#8f9468", "#a46842", "#d3c3a7", "#736958", "#c5b69d"];
        const textColors = ["#faf6ed", "#2f382b", "#faf6ed", "#40382d", "#faf6ed", "#40382d"];
        let entries = options.entries.map((entry) => entry.trim()).filter(Boolean);
        let presets = (options.presets || []).map((preset) => ({
            name: preset.name,
            entries: preset.entries.map((entry) => entry.trim()).filter(Boolean)
        }));
        let rotation = 0;
        let spinTimer;
        let spinning = false;
        entriesInput.value = entries.join("\n");

        function drawWheel() {
            const center = wheel.width / 2;
            const radius = center - 4;
            context.clearRect(0, 0, wheel.width, wheel.height);
            if (entries.length === 0) {
                context.beginPath();
                context.arc(center, center, radius, 0, Math.PI * 2);
                context.fillStyle = "#e4dbc6";
                context.fill();
                context.strokeStyle = "#d3c3a7";
                context.lineWidth = 3;
                context.stroke();
                return;
            }

            const slice = (Math.PI * 2) / entries.length;
            entries.forEach((entry, index) => {
                const start = -Math.PI / 2 + index * slice;
                const end = start + slice;
                context.beginPath();
                context.moveTo(center, center);
                context.arc(center, center, radius, start, end);
                context.closePath();
                context.fillStyle = colors[index % colors.length];
                context.fill();
                context.strokeStyle = "#efe5d4";
                context.lineWidth = 2;
                context.stroke();

                context.save();
                context.translate(center, center);
                context.rotate(start + slice / 2);
                context.textAlign = "right";
                context.textBaseline = "middle";
                context.fillStyle = textColors[index % textColors.length];
                context.font = "600 13px -apple-system, BlinkMacSystemFont, sans-serif";
                const label = entry.length > 18 ? `${entry.slice(0, 17)}…` : entry;
                context.fillText(label, radius - 16, 0, radius * 0.62);
                context.restore();
            });
        }

        function updateEntryStatus() {
            spinButton.disabled = entries.length < 2 || spinning;
            status.textContent = entries.length < 2
                ? "Fügt mindestens zwei Einträge hinzu, um das Rad zu starten."
                : `${entries.length} Einträge bereit.`;
            drawWheel();
        }

        function saveEntries() {
            entries = entriesInput.value.split("\n").map((entry) => entry.trim()).filter(Boolean);
            options.onEntriesChange([...entries]);
            updateEntryStatus();
        }

        function renderPresets(selectedIndex = "") {
            presetSelect.replaceChildren(new Option("Gruppe auswählen …", ""));
            presets.forEach((preset, index) => {
                presetSelect.add(new Option(preset.name, String(index)));
            });
            presetSelect.value = selectedIndex;
            presetLoadButton.disabled = !presetSelect.value;
            presetDeleteButton.disabled = !presetSelect.value;
        }

        function savePresets() {
            if (typeof options.onPresetsChange !== "function") return false;
            return options.onPresetsChange(presets.map((preset) => ({
                name: preset.name,
                entries: [...preset.entries]
            }))) !== false;
        }

        function savePreset() {
            saveEntries();
            const name = presetNameInput.value.trim();
            if (!name) {
                status.textContent = "Gebt der Gruppe zuerst einen Namen.";
                presetNameInput.focus();
                return;
            }
            if (entries.length < 2) {
                status.textContent = "Zum Speichern braucht eine Gruppe mindestens zwei Einträge.";
                return;
            }

            const existingIndex = presets.findIndex((preset) =>
                preset.name.toLowerCase() === name.toLowerCase()
            );
            const previousPresets = presets.map((preset) => ({
                name: preset.name,
                entries: [...preset.entries]
            }));
            const preset = { name, entries: [...entries] };
            if (existingIndex >= 0) presets[existingIndex] = preset;
            else presets.push(preset);

            const selectedIndex = existingIndex >= 0 ? existingIndex : presets.length - 1;
            if (!savePresets()) {
                presets = previousPresets;
                renderPresets();
                status.textContent = "Die Gruppe konnte nicht gespeichert werden.";
                return;
            }
            renderPresets(String(selectedIndex));
            status.textContent = `„${name}“ wurde gespeichert.`;
        }

        function loadPreset() {
            const preset = presets[Number(presetSelect.value)];
            if (!presetSelect.value || !preset) return;

            presetNameInput.value = preset.name;
            entriesInput.value = preset.entries.join("\n");
            saveEntries();
            status.textContent = `„${preset.name}“ wurde geladen.`;
        }

        function deletePreset() {
            const index = Number(presetSelect.value);
            if (!presetSelect.value || !presets[index]) return;

            const previousPresets = presets.map((preset) => ({
                name: preset.name,
                entries: [...preset.entries]
            }));
            const [deletedPreset] = presets.splice(index, 1);
            if (!savePresets()) {
                presets = previousPresets;
                renderPresets(String(index));
                status.textContent = "Die Gruppe konnte nicht gelöscht werden.";
                return;
            }
            renderPresets();
            status.textContent = `„${deletedPreset.name}“ wurde gelöscht.`;
        }

        function finishSpin(selectedEntry) {
            if (!spinning) return;
            window.clearTimeout(spinTimer);
            spinning = false;
            entriesInput.disabled = false;
            spinButton.disabled = entries.length < 2;
            status.textContent = `Ausgewählt: ${selectedEntry}`;
        }

        function spin() {
            if (spinning) return;
            saveEntries();
            if (entries.length < 2) return;

            const selectedIndex = Math.floor(Math.random() * entries.length);
            const selectedEntry = entries[selectedIndex];
            const currentOffset = ((rotation % 360) + 360) % 360;
            const selectedOffset = ((selectedIndex + 0.5) * 360 / entries.length + currentOffset) % 360;
            const adjustment = (360 - selectedOffset) % 360;
            rotation += 5 * 360 + adjustment;
            spinning = true;
            spinButton.disabled = true;
            entriesInput.disabled = true;
            status.textContent = "Das Rad dreht sich …";
            wheel.style.transform = `rotate(${rotation}deg)`;
            spinTimer = window.setTimeout(() => finishSpin(selectedEntry), 4300);
        }

        entriesInput.addEventListener("input", saveEntries);
        presetSelect.addEventListener("change", () => {
            presetLoadButton.disabled = !presetSelect.value;
            presetDeleteButton.disabled = !presetSelect.value;
        });
        presetSaveButton.addEventListener("click", savePreset);
        presetLoadButton.addEventListener("click", loadPreset);
        presetDeleteButton.addEventListener("click", deletePreset);
        spinButton.addEventListener("click", spin);
        renderPresets();
        updateEntryStatus();

        return () => window.clearTimeout(spinTimer);
    }
};
