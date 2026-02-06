export const IntroSequence = {
    init: (scene, canvas, state, ui) => {
        if (ui.enterBtn) {
            ui.enterBtn.onclick = () => {
                ui.landingOverlay.classList.add("hidden");
                ui.uiContainer.classList.add("visible");
                scene.activeCamera.attachControl(canvas, true);
            };
        }
    }
};
