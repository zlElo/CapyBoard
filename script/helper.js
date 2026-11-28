let mouseTimer;
const timeToWait = 3000;

function hideMouseNow() {
    document.body.classList.add('hide-mouse');
}

function resetMouseNow() {
    document.body.classList.remove('hide-mouse')
    clearTimeout(mouseTimer);
    mouseTimer = setTimeout(hideMouseNow, timeToWait);
}

// add mouse listener
window.addEventListener('mousedown', resetMouseNow)
window.addEventListener('mousemove', resetMouseNow)