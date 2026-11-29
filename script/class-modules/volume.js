window.CapyBoardModules ||= {};
window.CapyBoardModules.volume = {
    mount(container) {
        const heading = document.createElement("h3");
        heading.className = "section-heading";
        heading.textContent = "Lautstärkemesser";

        const description = document.createElement("p");
        description.className = "module-description";
        description.textContent = "Die Messung verwendet das Mikrofon dieses Geräts. Der Ton wird nicht aufgenommen oder gespeichert.";

        const meter = document.createElement("div");
        meter.className = "class-meter-track";
        meter.setAttribute("role", "meter");
        meter.setAttribute("aria-label", "Umgebungslautstärke");
        meter.setAttribute("aria-valuemin", "0");
        meter.setAttribute("aria-valuemax", "100");
        meter.setAttribute("aria-valuenow", "0");

        const fill = document.createElement("div");
        fill.className = "class-meter-fill";
        meter.append(fill);

        const levelText = document.createElement("p");
        levelText.className = "class-meter-level";
        levelText.textContent = "Noch keine Messung";

        const status = document.createElement("p");
        status.className = "module-status";
        status.setAttribute("role", "status");
        status.textContent = "Das Mikrofon wird erst nach dem Start der Messung angefragt.";

        const controls = document.createElement("div");
        controls.className = "class-module-controls";

        const startButton = document.createElement("button");
        startButton.className = "button button-primary";
        startButton.type = "button";
        startButton.textContent = "Messung starten";

        const stopButton = document.createElement("button");
        stopButton.className = "button";
        stopButton.type = "button";
        stopButton.textContent = "Messung beenden";
        stopButton.hidden = true;

        controls.append(startButton, stopButton);
        container.append(heading, description, meter, levelText, status, controls);

        let audioContext;
        let analyser;
        let stream;
        let animationFrame;
        let requestVersion = 0;
        let destroyed = false;

        function releaseAudio() {
            if (animationFrame) window.cancelAnimationFrame(animationFrame);
            animationFrame = undefined;
            stream?.getTracks().forEach((track) => track.stop());
            stream = undefined;
            analyser = undefined;
            if (audioContext && audioContext.state !== "closed") {
                const closingContext = audioContext;
                closingContext.close().catch((error) => {
                    console.error("Der Audio-Kontext konnte nicht geschlossen werden.", error);
                });
            }
            audioContext = undefined;
            startButton.disabled = false;
            stopButton.hidden = true;
            fill.style.width = "0%";
            meter.setAttribute("aria-valuenow", "0");
        }

        function sampleLevel() {
            if (!analyser) return;
            const samples = new Uint8Array(analyser.fftSize);
            analyser.getByteTimeDomainData(samples);
            const sum = samples.reduce((total, sample) => {
                const amplitude = (sample - 128) / 128;
                return total + amplitude * amplitude;
            }, 0);
            const level = Math.min(100, Math.round(Math.sqrt(sum / samples.length) * 350));
            fill.style.width = `${level}%`;
            meter.setAttribute("aria-valuenow", String(level));
            meter.setAttribute("aria-valuetext", `Lautstärkepegel ${level} von 100`);
            levelText.textContent = `Pegel: ${level} %`;
            animationFrame = window.requestAnimationFrame(sampleLevel);
        }

        async function startMeter() {
            if (!navigator.mediaDevices?.getUserMedia) {
                status.textContent = "Der Mikrofonzugriff ist in diesem Browser oder auf dieser Verbindung nicht verfügbar.";
                return;
            }
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) {
                status.textContent = "Dieser Browser unterstützt keine Audioanalyse.";
                return;
            }

            const request = ++requestVersion;
            startButton.disabled = true;
            status.textContent = "Warte auf die Mikrofonfreigabe …";

            try {
                const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
                if (destroyed || request !== requestVersion) {
                    microphone.getTracks().forEach((track) => track.stop());
                    return;
                }

                stream = microphone;
                audioContext = new AudioContextClass();
                await audioContext.resume();
                analyser = audioContext.createAnalyser();
                analyser.fftSize = 1024;
                audioContext.createMediaStreamSource(stream).connect(analyser);
                stopButton.hidden = false;
                status.textContent = "Messung läuft. Der Pegel wird nur lokal angezeigt.";
                sampleLevel();
            } catch (error) {
                console.error("Der Lautstärkemesser konnte nicht gestartet werden.", error);
                releaseAudio();
                if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
                    status.textContent = "Mikrofonzugriff wurde nicht erlaubt. Ändert die Browserfreigabe und versucht es erneut.";
                } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
                    status.textContent = "Es wurde kein Mikrofon gefunden.";
                } else {
                    status.textContent = "Das Mikrofon konnte nicht gestartet werden. Prüft die Browserfreigabe.";
                }
            }
        }

        function stopMeter() {
            requestVersion += 1;
            releaseAudio();
            status.textContent = "Messung beendet.";
            levelText.textContent = "Noch keine Messung";
        }

        startButton.addEventListener("click", startMeter);
        stopButton.addEventListener("click", stopMeter);

        return () => {
            destroyed = true;
            requestVersion += 1;
            releaseAudio();
        };
    }
};
