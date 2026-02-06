// ====================================================================
// V8 ENGINE SIMULATION - ORCHESTRATOR
// ====================================================================

import { initV8Hierarchy } from "../codeIa/v8-hierarchy.js";
import { updateEngineAnimation } from "../codeIa/engine-animation.js";
import { updatePhysicsSimulation } from "../codeIa/physics-simulation.js";
import { initExhaustSystems } from "../codeIa/exhaust-system.js";
import { UIManager, initTooltipSystem, initInteractiveLabels } from "./ui-manager.js";
import { setupScene } from "./scene-setup.js";
import { initVisualEffects } from "./visual-effects.js";
import { InputManager } from "./input-manager.js";
import { IntroSequence } from "./intro-sequence.js";
import { V8FiringOrder, FiringOffsets, gearRatios } from "./config.js";

const canvas = document.getElementById("renderCanvas");
const engine = new BABYLON.Engine(canvas, true, { antialias: true, stencil: true });

const GameState = {

    rpm: 0, targetRpm: 0, throttle: 0.0,
    isEngineRunning: false, isCranking: false, crankingTimer: 0,
    engineTemp: 22.0, ambientTemp: 22.0,

    currentGear: 0, currentSpeed: 0,
    isShifting: false, clutchValue: 1.0,
    reEngageTimer: 0, lastShiftWasDown: false,

    currentAngle: 0, explodeFactor: 0,
    targetExplodeFactor: 0, explorerState: 'IDLE',
    trackedMesh: null,


    currentModel: null,
    currentAnimationGroups: [],
    animatedMeshes: new Set(),
    initialPositions: new Map(),
    cylinderSets: [],
    crankshaftParts: [],
    camshaftParts: [],

    exhausts: null,
    cinematicPipeline: null,


    animationStartFrame: 0,
    animationLoopFrame: 101,
    gearRatios, V8FiringOrder, FiringOffsets
};

window.initialPositions = GameState.initialPositions;
window.animatedMeshes = GameState.animatedMeshes;
window.cylinderSets = GameState.cylinderSets;
window.crankshaftParts = GameState.crankshaftParts;
window.camshaftParts = GameState.camshaftParts;
window.currentAnimationGroups = GameState.currentAnimationGroups;

const createScene = function () {
    const scene = new BABYLON.Scene(engine);

    setupScene(scene, canvas);


    const visuals = initVisualEffects(scene);
    GameState.cinematicPipeline = visuals.pipeline;


    const ui = {
        shiftUpBtn: document.getElementById("shiftUpBtn"),
        shiftDownBtn: document.getElementById("shiftDownBtn"),
        ignitionBtn: document.getElementById("ignitionBtn"),
        throttleSlider: document.getElementById("throttleSlider"),
        throttleVal: document.getElementById("throttleVal"),
        phaseText: document.getElementById("phaseText"),
        enterBtn: document.getElementById("enterBtn"),
        landingOverlay: document.getElementById("landingOverlay"),
        uiContainer: document.getElementById("uiContainer")
    };


    InputManager.init(scene, GameState, ui);
    IntroSequence.init(scene, canvas, GameState, ui);
    UIManager.initTacho();


    console.log("🚀 Starting model loading from ./models/animated_engine_v8.glb");
    BABYLON.SceneLoader.ImportMesh("", "./models/", "animated_engine_v8.glb", scene, (meshes, ps, sk, ags) => {
        console.log("✅ Model loaded successfully!", meshes.length, "meshes found");
        const root = meshes[0];
        GameState.currentModel = root;


        root.scaling.setAll(1.2);
        root.position = new BABYLON.Vector3(0, -0.8, 0);

        GameState.currentAnimationGroups = ags;
        window.currentAnimationGroups = ags;

        initV8Hierarchy(meshes);
        initTooltipSystem(scene);
        initInteractiveLabels(scene, meshes);
        GameState.exhausts = initExhaustSystems(scene, GameState.currentModel);

        if (window.shadowGenerator) {
            meshes.forEach(m => { if (m.name !== "__root__") window.shadowGenerator.addShadowCaster(m); });
        }
    }, null, (scene, message, exception) => {
        console.error("❌ Failed to load model:", message, exception);
    });


    scene.onBeforeRenderObservable.add(() => {
        const dt = engine.getDeltaTime() / 1000;
        updatePhysicsSimulation({ GameState, dt, gearRatios, scene });
        updateEngineAnimation({ GameState, dt, scene });

        if (GameState.exhausts) GameState.exhausts.update(GameState.rpm);
        UIManager.updateTacho(GameState.rpm);


        const gearDisplay = document.getElementById("gearValue");
        if (gearDisplay) {
            gearDisplay.innerText = GameState.currentGear === 0 ? "N" : GameState.currentGear;
            gearDisplay.style.color = GameState.currentGear === 0 ? "var(--accent)" : "#fff";
        }
        const speedDisplay = document.getElementById("speedValue");
        if (speedDisplay) speedDisplay.innerText = Math.round(GameState.currentSpeed);
        const tempDisplay = document.getElementById("tempValue");
        if (tempDisplay) tempDisplay.innerText = GameState.engineTemp.toFixed(1) + "°C";

        if (ui.phaseText) {
            if (GameState.rpm > 0) {
                const phase = (GameState.currentAngle % 720);
                if (phase < 180) ui.phaseText.innerText = "INTAKE";
                else if (phase < 360) ui.phaseText.innerText = "COMPRESSION";
                else if (phase < 540) ui.phaseText.innerText = "POWER";
                else ui.phaseText.innerText = "EXHAUST";
                ui.phaseText.style.color = "#fff";
            } else {
                ui.phaseText.innerText = "ENGINE STANDBY";
                ui.phaseText.style.color = "var(--accent)";
            }
        }
    });

    return scene;
};

const scene = createScene();
engine.runRenderLoop(() => scene.render());
window.onresize = () => engine.resize();
