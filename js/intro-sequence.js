export const IntroSequence = {
    init: (scene, canvas, state, ui) => {
        if (!ui.enterBtn) return;

        ui.enterBtn.onclick = () => {
            console.log("🎬 Starting Intro Transition...");
            ui.landingOverlay.classList.add("hidden");
            ui.uiContainer.classList.add("visible");

            if (scene.activeCamera) {
                const camera = scene.activeCamera;
                camera.detachControl();
                camera.radius = 25;
                camera.alpha = -Math.PI / 2;
                camera.beta = Math.PI / 3;
                camera.target = new BABYLON.Vector3(0, 5, 0);
                const animFrames = 120;

                BABYLON.Animation.CreateAndStartAnimation("camTarget", camera, "target", 60, animFrames,
                    camera.target, new BABYLON.Vector3(0, -0.8, 0), BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);

                BABYLON.Animation.CreateAndStartAnimation("camRadius", camera, "radius", 60, animFrames,
                    camera.radius, 10, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);

                BABYLON.Animation.CreateAndStartAnimation("camAlpha", camera, "alpha", 60, animFrames,
                    camera.alpha, camera.alpha + Math.PI * 0.5, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);
                if (state.currentModel) {
                    state.currentModel.scaling.setAll(0.01);
                    BABYLON.Animation.CreateAndStartAnimation("modelScale", state.currentModel, "scaling", 60, animFrames,
                        new BABYLON.Vector3(0.01, 0.01, 0.01), new BABYLON.Vector3(1.2, 1.2, 1.2), BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);
                }
                setTimeout(() => {
                    camera.attachControl(canvas, true);
                    console.log("🏁 Intro Transition Complete.");
                }, (animFrames / 60) * 1000 + 100);
            }
        };
    }
};
