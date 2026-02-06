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
    // Engine
    rpm: 0, targetRpm: 0, throttle: 0.0,
    isEngineRunning: false, isCranking: false, crankingTimer: 0,
    engineTemp: 22.0, ambientTemp: 22.0,

    // Physics
    currentGear: 0, currentSpeed: 0,
    isShifting: false, clutchValue: 1.0,
    reEngageTimer: 0, lastShiftWasDown: false,

    // Animation
    currentAngle: 0, explodeFactor: 0,
    targetExplodeFactor: 0, explorerState: 'IDLE',
    trackedMesh: null, // For dynamic camera tracking

    // Objects
    currentModel: null,
    currentAnimationGroups: [],
    animatedMeshes: new Set(),
    initialPositions: new Map(),
    cylinderSets: [],
    crankshaftParts: [],
    camshaftParts: [],

    // Systems
    exhausts: null,
    cinematicPipeline: null, // Visuals integration

    // Config
    animationStartFrame: 0,
    animationLoopFrame: 101,
    gearRatios, V8FiringOrder, FiringOffsets
};

// Global Exports
window.initialPositions = GameState.initialPositions;
window.animatedMeshes = GameState.animatedMeshes;
window.cylinderSets = GameState.cylinderSets;
window.crankshaftParts = GameState.crankshaftParts;
window.camshaftParts = GameState.camshaftParts;
window.currentAnimationGroups = GameState.currentAnimationGroups;

const createScene = function () {
    const scene = new BABYLON.Scene(engine);

    // 1. Setup Environment
    setupScene(scene, canvas);

    // 2. Visual Effects
    const visuals = initVisualEffects(scene);
    GameState.cinematicPipeline = visuals.pipeline;

    // 3. UI Entities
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

    // 4. Input & Intro
    InputManager.init(scene, GameState, ui);
    IntroSequence.init(scene, canvas, GameState, ui);
    UIManager.initTacho();

    // 5. Load Model
    BABYLON.SceneLoader.ImportMesh("", "models/", "animated_engine_v8.glb", scene, (meshes, ps, sk, ags) => {
        const root = meshes[0];
        GameState.currentModel = root;
        root.scaling.setAll(1.2);
        root.position.y = -0.8;

        GameState.currentAnimationGroups = ags;
        window.currentAnimationGroups = ags;

        initV8Hierarchy(meshes);
        initTooltipSystem(scene);
        initInteractiveLabels(scene, meshes);
        GameState.exhausts = initExhaustSystems(scene, GameState.currentModel);

        if (window.shadowGenerator) {
            meshes.forEach(m => { if (m.name !== "__root__") window.shadowGenerator.addShadowCaster(m); });
        }
    });

    // 6. Loop
    scene.onBeforeRenderObservable.add(() => {
        const dt = engine.getDeltaTime() / 1000;
        updatePhysicsSimulation({ GameState, dt, gearRatios, scene });
        updateEngineAnimation({ GameState, dt, scene });

        if (GameState.exhausts) GameState.exhausts.update(GameState.rpm);
        UIManager.updateTacho(GameState.rpm);

        // Camera tracking for clicked parts
        if (GameState.trackedMesh && scene.activeCamera) {
            const center = GameState.trackedMesh.getBoundingInfo().boundingBox.centerWorld;
            const lerpSpeed = 0.05;
            scene.activeCamera.target.x += (center.x - scene.activeCamera.target.x) * lerpSpeed;
            scene.activeCamera.target.y += (center.y - scene.activeCamera.target.y) * lerpSpeed;
            scene.activeCamera.target.z += (center.z - scene.activeCamera.target.z) * lerpSpeed;
        }

        // Final UI Updates that orchestrator handles directly
        const gearDisplay = document.getElementById("gearValue");
        if (gearDisplay) {
            gearDisplay.innerText = GameState.currentGear === 0 ? "N" : GameState.currentGear;
            gearDisplay.style.color = GameState.currentGear === 0 ? "var(--accent)" : "#fff";
        }
        const speedDisplay = document.getElementById("speedValue");
        if (speedDisplay) speedDisplay.innerText = Math.round(GameState.currentSpeed);
        const rpmDisplay = document.getElementById("rpmValue");
        if (rpmDisplay) rpmDisplay.innerText = Math.round(GameState.rpm);
        const tempDisplay = document.getElementById("tempValue");
        if (tempDisplay) tempDisplay.innerText = GameState.engineTemp.toFixed(1) + "°C";

        // Logic for Phase text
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
