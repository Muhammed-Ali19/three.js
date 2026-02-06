export function initExhaustSystems(scene, currentModel) {
    const createSmoke = (name, position) => {
        const ps = new BABYLON.ParticleSystem(name, 2000, scene);
        ps.particleTexture = new BABYLON.Texture("https://www.babylonjs-playground.com/textures/flare.png", scene);
        const emitter = new BABYLON.TransformNode(name + "_emitter", scene);
        emitter.position = position;
        emitter.parent = currentModel;
        ps.emitter = emitter;
        ps.emitRate = 0;
        ps.start();
        return ps;
    };

    const left = createSmoke("left", new BABYLON.Vector3(0.8, 0.5, 3.0));
    const right = createSmoke("right", new BABYLON.Vector3(-0.8, 0.5, 3.0));

    return {
        update: (rpm) => {
            const rate = Math.max(0.1, rpm / 50);
            left.emitRate = rate;
            right.emitRate = rate;
        }
    };
}
