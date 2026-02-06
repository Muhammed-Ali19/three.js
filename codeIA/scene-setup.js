export function setupScene(scene, canvas) {
    const skybox = BABYLON.MeshBuilder.CreateBox("skybox", { size: 500 }, scene);
    const skyboxMaterial = new BABYLON.StandardMaterial("skyboxMat", scene);
    skyboxMaterial.backFaceCulling = false;
    skyboxMaterial.disableLighting = true;
    skyboxMaterial.emissiveColor = new BABYLON.Color3(0.95, 0.95, 0.95); // White walls
    skybox.material = skyboxMaterial;
    skybox.infiniteDistance = true;

    const keyLight = new BABYLON.SpotLight("keyLight", new BABYLON.Vector3(5, 12, 8), new BABYLON.Vector3(-0.3, -1, -0.5), Math.PI / 3, 2, scene);
    keyLight.intensity = 8.0;

    const shadowGenerator = new BABYLON.ShadowGenerator(2048, keyLight);
    shadowGenerator.useBlurExponentialShadowMap = true;
    window.shadowGenerator = shadowGenerator;

    const ground = BABYLON.MeshBuilder.CreateGround("ground", { width: 100, height: 100 }, scene);
    ground.position.y = -1.5;
    const groundMat = new BABYLON.StandardMaterial("groundMat", scene);
    groundMat.diffuseColor = new BABYLON.Color3(0.7, 0.7, 0.72);
    ground.material = groundMat;
    ground.receiveShadows = true;

    const camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2, Math.PI / 2.5, 10, BABYLON.Vector3.Zero(), scene);
    camera.attachControl(canvas, true);
    scene.activeCamera = camera;

    new BABYLON.HemisphericLight("hemi", new BABYLON.Vector3(0, 1, 0), scene).intensity = 0.3;
}
