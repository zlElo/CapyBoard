window.CapyBoardModules ||= {};
window.CapyBoardModules.clock = {
    mount(container) {
        const heading = document.createElement("h3");
        heading.className = "section-heading";
        heading.textContent = "Uhrzeit";

        const display = document.createElement("div");
        display.className = "class-clock-display";

        const time = document.createElement("p");
        time.className = "class-clock-time";
        time.setAttribute("aria-label", "Aktuelle Uhrzeit");

        const date = document.createElement("p");
        date.className = "class-clock-date";

        display.append(time, date);
        container.append(heading, display);

        let timer;
        function updateClock() {
            const now = new Date();
            time.textContent = new Intl.DateTimeFormat("de-DE", {
                hour: "2-digit",
                minute: "2-digit",
                hourCycle: "h23"
            }).format(now);
            date.textContent = new Intl.DateTimeFormat("de-DE", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
            }).format(now);
            timer = window.setTimeout(updateClock, 1000 - now.getMilliseconds());
        }

        updateClock();
        return () => window.clearTimeout(timer);
    }
};
