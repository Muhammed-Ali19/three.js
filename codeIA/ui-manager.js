import { partInfo } from "../js/config.js";

export const UIManager = {
    initTacho: () => {
        const canvas = document.getElementById("tachoCanvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        // ... (Tacho Drawing Logic ignored for now, but UIManager object remains)
    },
    updateTacho: (rpm) => {
        // ... (Update Logic)
    }
};

export function initTooltipSystem(scene) {
    // ... (Tooltip Logic)
}

export function initInteractiveLabels(scene, meshes) {
    // ... (Labels Logic)
}
