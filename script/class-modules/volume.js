window.CapyBoardModules ||= {};
window.CapyBoardModules.volume = {
    mount(container) {
        container.innerHTML = `
            <h3 class="section-heading">Lautstärkemesser</h3>
            <p class="module-description">Das Mikrofon misst die Lautstärke, nimmt aber keinen Ton auf.</p>
            <div class="class-meter-track" role="meter" aria-label="Umgebungslautstärke"
                aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                <div class="class-meter-fill"></div>
            </div>
            <p class="class-meter-level">Noch keine Messung</p>
            <p class="module-status" role="status">Das Mikrofon wird erst nach dem Start der Messung angefragt.</p>
            <div class="class-module-controls">
                <button class="button button-primary" type="button" data-start>Messung starten</button>
                <button class="button" type="button" data-stop hidden>Messung beenden</button>
            </div>
        `;

        const meter = container.querySelector(".class-meter-track");
        const fill = container.querySelector(".class-meter-fill");
        const levelText = container.querySelector(".class-meter-level");
        const status = container.querySelector(".module-status");
        const startButton = container.querySelector("[data-start]");
        const stopButton = container.querySelector("[data-stop]");

        let stream;
        let audioContext;
        let analyser;
        let updateTimer;
        let requestNumber = 0;

        function stopAudio() {
            window.clearInterval(updateTimer);
            stream?.getTracks().forEach((track) => track.stop());

            if (audioContext && audioContext.state !== "closed") {
                audioContext.close().catch((error) => {
                    console.error("Der Audio-Kontext konnte nicht geschlossen werden.", error);
                });
            }

            stream = undefined;
            audioContext = undefined;
            analyser = undefined;
            startButton.disabled = false;
            stopButton.hidden = true;
            fill.style.width = "0%";
            meter.setAttribute("aria-valuenow", "0");
            meter.setAttribute("aria-valuetext", "Noch keine Messung");
            levelText.textContent = "Noch keine Messung";
        }

        function updateMeter() {
            if (!analyser) return;

            const samples = new Uint8Array(analyser.fftSize);
            analyser.getByteTimeDomainData(samples);

            let total = 0;
            for (const sample of samples) {
                const amplitude = (sample - 128) / 128;
                total += amplitude * amplitude;
            }

            const level = Math.min(100, Math.round(Math.sqrt(total / samples.length) * 350));
            fill.style.width = `${level}%`;
            meter.setAttribute("aria-valuenow", String(level));
            meter.setAttribute("aria-valuetext", `Lautstärkepegel ${level} von 100`);
            levelText.textContent = `Pegel: ${level} %`;
        }

        function messageForError(error) {
            if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
                return "Mikrofonzugriff wurde nicht erlaubt. Ändert die Browserfreigabe und versucht es erneut.";
            }
            if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
                return "Es wurde kein Mikrofon gefunden.";
            }
            return "Das Mikrofon konnte nicht gestartet werden. Prüft die Browserfreigabe.";
        }

        async function startMeter() {
            if (!navigator.mediaDevices?.getUserMedia) {
                status.textContent = "Der Mikrofonzugriff ist in diesem Browser oder auf dieser Verbindung nicht verfügbar.";
                return;
            }

            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) {
                status.textContent = "Dieser Browser unterstützt keine Audioanalyse.";
                return;
            }

            const request = ++requestNumber;
            startButton.disabled = true;
            status.textContent = "Warte auf die Mikrofonfreigabe …";

            try {
                const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
                if (request !== requestNumber) {
                    microphone.getTracks().forEach((track) => track.stop());
                    return;
                }

                stream = microphone;
                audioContext = new AudioContext();
                await audioContext.resume();
                if (request !== requestNumber) return;

                analyser = audioContext.createAnalyser();
                analyser.fftSize = 1024;
                audioContext.createMediaStreamSource(stream).connect(analyser);

                status.textContent = "Messung läuft.";
                stopButton.hidden = false;
                updateMeter();
                updateTimer = window.setInterval(updateMeter, 300);
            } catch (error) {
                if (request !== requestNumber) return;
                console.error("Der Lautstärkemesser konnte nicht gestartet werden.", error);
                stopAudio();
                status.textContent = messageForError(error);
            }
        }

        function stopMeter() {
            requestNumber += 1;
            stopAudio();
            status.textContent = "Messung beendet.";
        }

        startButton.addEventListener("click", startMeter);
        stopButton.addEventListener("click", stopMeter);

        return stopMeter;
    }
};
