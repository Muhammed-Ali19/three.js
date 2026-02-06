import { partInfo } from "./config.js";

export const UIManager = {
    initTacho: () => {
        const canvas = document.getElementById("tachoCanvas");
        if (!canvas) return;
        canvas.width = 240;
        canvas.height = 240;
        UIManager.drawTacho(canvas.getContext("2d"), 0);
    },

    drawTacho: (ctx, rpm) => {
        const w = 240;
        const h = 240;
        ctx.clearRect(0, 0, w, h);

        const centerX = w / 2;
        const centerY = h / 2;
        const radius = 90;

        // Background
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius + 10, 0, 2 * Math.PI);
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.fill();

        // Graduation
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 2;
        for (let i = 0; i <= 8; i++) {
            const angle = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
            ctx.beginPath();
            ctx.moveTo(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius);
            ctx.lineTo(centerX + Math.cos(angle) * (radius - 15), centerY + Math.sin(angle) * (radius - 15));
            ctx.stroke();
        }

        // Needle
        const rpmRatio = Math.min(rpm / 8000, 1);
        const needleAngle = Math.PI * 0.75 + rpmRatio * Math.PI * 1.5;

        ctx.shadowBlur = 15;
        ctx.shadowColor = "rgba(255, 69, 0, 0.8)";
        ctx.beginPath();
        ctx.lineWidth = 4;
        ctx.strokeStyle = "var(--accent)";
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + Math.cos(needleAngle) * radius, centerY + Math.sin(needleAngle) * radius);
        ctx.stroke();
        ctx.shadowBlur = 0;
    },

    updateTacho: (rpm) => {
        const canvas = document.getElementById("tachoCanvas");
        if (canvas) UIManager.drawTacho(canvas.getContext("2d"), rpm);
    },

    selectPart: (mesh, state, x, y) => {
        const tooltip = document.getElementById('partTooltip');
        if (!tooltip) return;

        // 1. Reset previous selection visual
        if (state.trackedMesh && state.trackedMesh.material) {
            state.trackedMesh.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
        }

        // 2. Set new selection
        state.trackedMesh = mesh;
        if (!mesh) {
            tooltip.classList.remove('visible');
            return;
        }

        // 3. Find info and color from config.js
        let info = null;
        for (const [key, data] of Object.entries(partInfo)) {
            if (mesh.name.toLowerCase().includes(key.toLowerCase())) {
                info = data;
                break;
            }
        }

        if (info) {
            // Apply highlight color from config.js
            if (info.color && mesh.material) {
                mesh.material.emissiveColor = BABYLON.Color3.FromHexString(info.color);
            }

            tooltip.querySelector('.part-name').textContent = info.name;
            tooltip.querySelector('.part-function').textContent = info.desc;
            tooltip.querySelector('.part-specs').textContent = "Model Specs: " + mesh.uniqueId;
        } else {
            tooltip.querySelector('.part-name').textContent = mesh.name;
            tooltip.querySelector('.part-function').textContent = "Composant V8";
            tooltip.querySelector('.part-specs').textContent = "ID: " + mesh.uniqueId;
        }

        // 4. Update Position if coordinates provided
        if (x !== undefined && y !== undefined) {
            tooltip.style.left = x + 'px';
            tooltip.style.top = y + 'px';
        }

        tooltip.classList.add('visible');
    }
};

export function initTooltipSystem(scene) {
    const tooltip = document.getElementById('partTooltip');
    const canvas = scene.getEngine().getRenderingCanvas();

    let currentHoveredMesh = null;

    canvas.addEventListener('mousemove', (evt) => {
        const pickResult = scene.pick(scene.pointerX, scene.pointerY);

        if (pickResult.hit && pickResult.pickedMesh && pickResult.pickedMesh.name !== '__root__') {
            const meshName = pickResult.pickedMesh.name.toLowerCase();
            let info = null;

            for (const [key, data] of Object.entries(partInfo)) {
                if (pickResult.pickedMesh.name.toLowerCase().includes(key.toLowerCase())) {
                    info = data;
                    break;
                }
            }

            if (!info) {
                info = { name: pickResult.pickedMesh.name, desc: "Composant V8", color: "#fff" };
            }

            if (currentHoveredMesh !== pickResult.pickedMesh) {
                currentHoveredMesh = pickResult.pickedMesh;
                tooltip.querySelector('.part-name').textContent = info.name;
                tooltip.querySelector('.part-function').textContent = info.desc;
                tooltip.querySelector('.part-specs').textContent = "Model Specs: " + pickResult.pickedMesh.uniqueId;
                tooltip.style.left = (evt.clientX + 20) + 'px';
                tooltip.style.top = (evt.clientY + 20) + 'px';
                tooltip.classList.add('visible');
            }
        } else {
            if (currentHoveredMesh) {
                currentHoveredMesh = null;
                tooltip.classList.remove('visible');
            }
        }
    });

    canvas.addEventListener('mouseleave', () => {
        currentHoveredMesh = null;
        tooltip.classList.remove('visible');
    });
}

export function initInteractiveLabels(scene, meshes) {
    // Labels logic was minimal in monolithic, can be expanded later
    console.log("Interactive Labels Initialized (Placeholder)");
}
