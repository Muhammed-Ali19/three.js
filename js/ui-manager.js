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
        const radius = 95;

        // 1. Outer Ring / Glow
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius - 2, Math.PI * 0.75, Math.PI * 2.25);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
        ctx.lineWidth = 10;
        ctx.stroke();

        // 2. Scale Numbers & Ticks
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "800 12px 'JetBrains Mono'";

        for (let i = 0; i <= 8; i++) {
            const angle = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
            const isRedline = i >= 7;

            // Major Ticks
            ctx.beginPath();
            ctx.lineWidth = isRedline ? 3 : 2;
            ctx.strokeStyle = isRedline ? "#ff3300" : "rgba(255,255,255,0.4)";
            ctx.moveTo(centerX + Math.cos(angle) * (radius - 5), centerY + Math.sin(angle) * (radius - 5));
            ctx.lineTo(centerX + Math.cos(angle) * (radius - 18), centerY + Math.sin(angle) * (radius - 18));
            ctx.stroke();

            // Numbers
            const txtRadius = radius - 32;
            ctx.fillStyle = isRedline ? "#ff3300" : "rgba(255,255,255,0.8)";
            ctx.fillText(i, centerX + Math.cos(angle) * txtRadius, centerY + Math.sin(angle) * txtRadius);

            // Minor Ticks
            if (i < 8) {
                for (let j = 1; j < 5; j++) {
                    const subAngle = angle + (j / 4) * (Math.PI * 1.5 / 8);
                    ctx.beginPath();
                    ctx.lineWidth = 1;
                    ctx.strokeStyle = (i >= 7) ? "#ff330044" : "rgba(255,255,255,0.1)";
                    ctx.moveTo(centerX + Math.cos(subAngle) * (radius - 5), centerY + Math.sin(subAngle) * (radius - 5));
                    ctx.lineTo(centerX + Math.cos(subAngle) * (radius - 10), centerY + Math.sin(subAngle) * (radius - 10));
                    ctx.stroke();
                }
            }
        }

        // 3. Digital Glass Center
        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 50);
        gradient.addColorStop(0, "rgba(30,30,35,0.9)");
        gradient.addColorStop(1, "rgba(10,10,12,0.95)");
        ctx.beginPath();
        ctx.arc(centerX, centerY, 55, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.1)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // 4. "RPM x 1000" Label
        ctx.font = "800 8px 'JetBrains Mono'";
        ctx.fillStyle = "var(--accent)";
        ctx.fillText("RPM x 1000", centerX, centerY + 30);

        // 5. Digital Readout in center
        ctx.font = "800 24px 'JetBrains Mono'";
        ctx.fillStyle = "#fff";
        ctx.fillText(Math.round(rpm), centerX, centerY);

        // 6. Needle
        const rpmRatio = Math.min(rpm / 8000, 1.1); // Allow slightly over redline for effect
        const needleAngle = Math.PI * 0.75 + rpmRatio * Math.PI * 1.5;

        // Needle Glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#ff3300";
        ctx.beginPath();
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.strokeStyle = "#ff3300";
        ctx.moveTo(centerX + Math.cos(needleAngle) * 10, centerY + Math.sin(needleAngle) * 10);
        ctx.lineTo(centerX + Math.cos(needleAngle) * (radius - 8), centerY + Math.sin(needleAngle) * (radius - 8));
        ctx.stroke();

        // Needle Center Cap
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#ff3300";
        ctx.fill();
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
