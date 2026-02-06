export function updateEngineAnimation(params) {
    const { GameState, dt, scene } = params;

    if (GameState.rpm > 0) {
        GameState.currentAngle += (GameState.rpm / 60) * 360 * dt;
        GameState.currentAngle %= 720;
    }

    if (GameState.explorerState === 'ANIMATING') {
        const diff = GameState.targetExplodeFactor - GameState.explodeFactor;
        if (Math.abs(diff) < 0.001) {
            GameState.explodeFactor = GameState.targetExplodeFactor;
            GameState.explorerState = 'IDLE';
        } else {
            GameState.explodeFactor += diff * 0.1;
        }
    }

    // 3. Thermal Glow
    const engineTemp = GameState.engineTemp;
    const hasHeat = engineTemp > 40;
    if (hasHeat) {
        const heatIntensity = Math.min((engineTemp - 40) / 45, 3.5);
        const heatColor = new BABYLON.Color3(heatIntensity, heatIntensity * 0.1, 0);

        scene.meshes.forEach(m => {
            if (!m.material || m.name === "__root__" || m.name.toLowerCase().includes("skybox")) return;

            // SKIP thermal glow for the selected/tracked mesh to preserve its highlight color
            if (GameState.trackedMesh && m === GameState.trackedMesh) return;

            const name = m.name.toLowerCase();

            if (name.includes("piston") || name.includes("cylinder") || name.includes("rod") ||
                name.includes("crank") || name.includes("exhaust") || name.includes("block")) {

                if (m.material.emissiveColor) m.material.emissiveColor = heatColor;
            }
        });
    } else {
        scene.meshes.forEach(m => {
            if (m.material && m.material.emissiveColor) {
                m.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
            }
        });
    }

    // GLB Animations
    if (GameState.currentAnimationGroups.length > 0) {
        GameState.currentAnimationGroups.forEach(ag => {
            const ratio = (GameState.currentAngle % 720) / 720;
            const targetFrame = ag.from + GameState.animationStartFrame + ((GameState.animationLoopFrame - GameState.animationStartFrame) * ratio);
            if (!ag.isPlaying) ag.play(true);
            ag.pause();
            ag.goToFrame(targetFrame);
        });
    }

    // Mesh Explosion Positioning
    scene.meshes.forEach(mesh => {
        const initial = GameState.initialPositions.get(mesh.uniqueId);
        if (initial && mesh.name !== "__root__") {
            const offset = initial.direction.scale(GameState.explodeFactor * 3);
            if (!GameState.animatedMeshes.has(mesh.uniqueId)) {
                mesh.position.copyFrom(initial.position).addInPlace(offset);
            } else {
                mesh.position.addInPlace(offset);
            }
        }
    });
}
