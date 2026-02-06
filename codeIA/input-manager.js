export const InputManager = {
    init: (scene, state, ui) => {
        window.addEventListener("keydown", (e) => {
            if (e.code === "Space") state.throttle = 1.0;
            if (e.key === "ArrowUp") { e.preventDefault(); /* Shift Up Logic */ }
            if (e.key === "ArrowDown") { e.preventDefault(); /* Shift Down Logic */ }
        });
        window.addEventListener("keyup", (e) => { if (e.code === "Space") state.throttle = 0.0; });

        if (ui.throttleSlider) {
            ui.throttleSlider.oninput = (e) => {
                state.throttle = e.target.value / 100;
            };
        }

        if (ui.ignitionBtn) {
            ui.ignitionBtn.onclick = () => {
                state.isEngineRunning = !state.isEngineRunning;
            };
        }
    }
};
