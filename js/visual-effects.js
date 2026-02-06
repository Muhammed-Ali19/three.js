export function initVisualEffects(scene) {
    const pipe = new BABYLON.DefaultRenderingPipeline("cinematic", true, scene, [scene.activeCamera]);
    pipe.bloomEnabled = true;
    return {
        pipeline: pipe
    };
}
