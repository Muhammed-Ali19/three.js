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
