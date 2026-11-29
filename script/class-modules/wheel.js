window.CapyBoardModules ||= {};
window.CapyBoardModules.wheel = {
    mount(container, options) {
        const heading = document.createElement("h3");
        heading.className = "section-heading";
        heading.textContent = "Glücksrad";

        const description = document.createElement("p");
        description.className = "module-description";
        description.textContent = "Tragt Namen oder Aufgaben ein – eine Zeile pro Feld.";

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

        const status = document.createElement("p");
        status.className = "class-wheel-result";
        status.setAttribute("aria-live", "polite");
        status.textContent = "Fügt mindestens zwei Einträge hinzu, um das Rad zu starten.";

        const spinButton = document.createElement("button");
        spinButton.className = "button button-primary";
        spinButton.type = "button";
        spinButton.textContent = "Drehen";
        spinButton.disabled = true;

        container.append(heading, description, wheelStage, entriesLabel, status, spinButton);

        const context = wheel.getContext("2d");
        const colors = ["#3e4b38", "#8f9468", "#a46842", "#d3c3a7", "#736958", "#c5b69d"];
        const textColors = ["#faf6ed", "#2f382b", "#faf6ed", "#40382d", "#faf6ed", "#40382d"];
        let entries = options.entries.map((entry) => entry.trim()).filter(Boolean);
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
        spinButton.addEventListener("click", spin);
        updateEntryStatus();

        return () => window.clearTimeout(spinTimer);
    }
};
