import { UIManager } from "./ui-manager.js";

export const InputManager = {
    init: (scene, state, ui) => {
        const { shiftUpBtn, shiftDownBtn, ignitionBtn, throttleSlider, throttleVal } = ui;

        const changeGear = (dir) => {
            if (!state.isEngineRunning || state.isShifting) return;

            if (dir === 1 && state.currentGear < 6) {
                state.currentGear++;
                state.isShifting = true;
                state.clutchValue = 0.85;
                state.lastShiftWasDown = false;
                setTimeout(() => {
                    state.isShifting = false;
                    state.reEngageTimer = 0.0;
                }, 800);
            } else if (dir === -1 && state.currentGear > 0) {
                state.currentGear--;
                state.isShifting = true;
                state.clutchValue = 0.85;
                state.lastShiftWasDown = true;
                setTimeout(() => {
                    state.isShifting = false;
                    state.reEngageTimer = 0.0;
                }, 400);
            }
        };

        // Click Handlers
        if (shiftUpBtn) shiftUpBtn.onclick = () => changeGear(1);
        if (shiftDownBtn) shiftDownBtn.onclick = () => changeGear(-1);

        if (ignitionBtn) {
            ignitionBtn.onclick = () => {
                if (!state.isEngineRunning && !state.isCranking) {
                    // Ignition sequence
                    state.isCranking = true;
                    state.targetRpm = 1200;
                    ignitionBtn.classList.add("cranking");
                    setTimeout(() => {
                        state.isCranking = false;
                        state.isEngineRunning = true;
                        ignitionBtn.classList.remove("cranking");
                        ignitionBtn.classList.add("active");
                    }, 1200);
                } else if (state.isEngineRunning) {
                    state.isEngineRunning = false;
                    ignitionBtn.classList.remove("active");
                }
            };
        }

        // Keys
        window.addEventListener("keydown", (e) => {
            if (e.code === "Space") state.throttle = 1.0;
            if (e.key === "ArrowUp") { e.preventDefault(); changeGear(1); }
            if (e.key === "ArrowDown") { e.preventDefault(); changeGear(-1); }
        });
        window.addEventListener("keyup", (e) => { if (e.code === "Space") state.throttle = 0.0; });

        // Throttle Slider
        if (throttleSlider) {
            throttleSlider.oninput = (e) => {
                state.throttle = e.target.value / 100;
                if (throttleVal) throttleVal.innerText = e.target.value + "%";
            };
        }

        // Explorer Button (Explosion)
        const debugPartsBtn = document.getElementById("debugPartsBtn");
        if (debugPartsBtn) {
            let isExploded = false;
            debugPartsBtn.onclick = () => {
                isExploded = !isExploded;
                state.targetExplodeFactor = isExploded ? 1.0 : 0;
                state.explorerState = 'ANIMATING';
                debugPartsBtn.textContent = isExploded ? "🔧 REMONTER MOTEUR" : "🔍 EXPLORER PIÈCES";
            };
        }

        // Click to Focus on Parts
        scene.onPointerDown = (evt, pickResult) => {
            if (pickResult.hit && pickResult.pickedMesh && pickResult.pickedMesh.name !== "__root__") {
                // Focus camera ONCE on click (Center on part)
                if (scene.activeCamera) {
                    const center = pickResult.pickedMesh.getBoundingInfo().boundingBox.centerWorld;
                    scene.activeCamera.setTarget(center);
                }

                // Show part info and HIGHLIGHT color from config.js via UIManager
                if (UIManager && UIManager.selectPart) {
                    UIManager.selectPart(pickResult.pickedMesh, state, evt.clientX, evt.clientY);
                }
            } else {
                state.trackedMesh = null;
                if (scene.activeCamera) {
                    scene.activeCamera.setTarget(BABYLON.Vector3.Zero());
                }
                // Hide tooltip if clicking void
                if (UIManager && UIManager.selectPart) {
                    UIManager.selectPart(null, state);
                }
            }
        };
    }
};
