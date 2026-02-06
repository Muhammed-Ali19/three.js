const canvas = document.getElementById("renderCanvas");

const engine = new BABYLON.Engine(canvas, true, {
    antialias: true, preserveDrawingBuffer: true, stencil: true
});

// Global State (accessible to UI and Explorer)
let rpm = 0;
let targetRpm = 0;
let rpmAcceleration = 1400;
let currentAngle = 0;
let explodeFactor = 0;
let targetExplodeFactor = 0;
let explorerState = 'IDLE'; // IDLE, ANIMATING
let trackedMesh = null; // Pour le suivi dynamique de la caméra
let currentModel = null;
let isUserScrubbing = false;
let isEngineRunning = false;
let engineTemp = 22.0;
let ambientTemp = 22.0;
let animationStartFrame = 0;
let animationLoopFrame = 101;
let currentAnimationGroups = [];
let cinematicPipeline = null;
let engineSound = null;
const initialPositions = new Map();
const animatedMeshes = new Set();
const cylinderSets = [];
const crankshaftParts = [];
const camshaftParts = [];

const createScene = function () {
    const scene = new BABYLON.Scene(engine);
    scene.clearColor = new BABYLON.Color4(0.04, 0.04, 0.05, 1);

    const camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2, Math.PI / 2.5, 10, BABYLON.Vector3.Zero(), scene);
    camera.wheelPrecision = 50;
    camera.lowerRadiusLimit = 2;
    camera.upperRadiusLimit = 100; // Augmenté pour permettre l'intro à 60
    camera.attachControl(canvas, true);
    camera.minZ = 0.1;
    camera.maxZ = 1000;

    // === PREMIUM VISUAL BACKGROUND ===

    // 1. Garage Photo Background
    const skybox = BABYLON.MeshBuilder.CreateBox("skybox", { size: 500 }, scene);
    const skyboxMaterial = new BABYLON.StandardMaterial("skyboxMat", scene);
    skyboxMaterial.backFaceCulling = false;
    skyboxMaterial.disableLighting = true;

    // Create clean white walls (simple solid color)
    skyboxMaterial.emissiveColor = new BABYLON.Color3(0.95, 0.95, 0.95); // White walls

    // No texture needed for solid white walls
    skybox.material = skyboxMaterial;
    skybox.infiniteDistance = true;

    // 2. Enhanced Lighting Setup (3-Point Studio Lighting)
    // Key Light (Main)
    const keyLight = new BABYLON.SpotLight("keyLight",
        new BABYLON.Vector3(5, 12, 8),
        new BABYLON.Vector3(-0.3, -1, -0.5),
        Math.PI / 3, 2, scene);
    keyLight.intensity = 8.0;
    keyLight.diffuse = new BABYLON.Color3(1, 0.95, 0.9); // Warm white

    // Fill Light (Softer, opposite side)
    const fillLight = new BABYLON.DirectionalLight("fillLight",
        new BABYLON.Vector3(-1, -0.5, -1), scene);
    fillLight.intensity = 0.4;
    fillLight.diffuse = new BABYLON.Color3(0.6, 0.7, 0.9); // Cool blue

    // Rim Light (Edge definition)
    const rimLight = new BABYLON.SpotLight("rimLight",
        new BABYLON.Vector3(-8, 5, -5),
        new BABYLON.Vector3(1, -0.3, 0.5),
        Math.PI / 4, 3, scene);
    rimLight.intensity = 4.0;
    rimLight.diffuse = new BABYLON.Color3(0.8, 0.9, 1.0); // Cool highlight

    // Ambient base
    const hemiLight = new BABYLON.HemisphericLight("hemiLight", new BABYLON.Vector3(0, 1, 0), scene);
    hemiLight.intensity = 0.3;
    hemiLight.groundColor = new BABYLON.Color3(0.05, 0.05, 0.08);

    // Shadow Generator (Key Light only for performance)
    const shadowGenerator = new BABYLON.ShadowGenerator(2048, keyLight);
    shadowGenerator.useBlurExponentialShadowMap = true;
    shadowGenerator.blurKernel = 64;
    shadowGenerator.darkness = 0.4;

    // 3. Premium Studio Floor
    const ground = BABYLON.MeshBuilder.CreateGround("ground", { width: 100, height: 100 }, scene);
    ground.position.y = -1.5;
    const groundMat = new BABYLON.StandardMaterial("groundMat", scene);

    // Clean garage floor (light concrete/epoxy)
    groundMat.diffuseColor = new BABYLON.Color3(0.7, 0.7, 0.72); // Light gray concrete
    groundMat.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3);
    groundMat.specularPower = 64; // Semi-gloss finish

    // Subtle concrete texture
    const floorTexture = new BABYLON.DynamicTexture("floorTexture", 1024, scene);
    const floorCtx = floorTexture.getContext();
    floorCtx.fillStyle = "#b8b8ba";
    floorCtx.fillRect(0, 0, 1024, 1024);

    // Add subtle noise for concrete texture
    for (let i = 0; i < 5000; i++) {
        const x = Math.random() * 1024;
        const y = Math.random() * 1024;
        const brightness = Math.random() * 30 - 15;
        floorCtx.fillStyle = `rgba(${180 + brightness}, ${180 + brightness}, ${182 + brightness}, 0.3)`;
        floorCtx.fillRect(x, y, 2, 2);
    }
    floorTexture.update();

    groundMat.diffuseTexture = floorTexture;
    groundMat.diffuseTexture.uScale = 10;
    groundMat.diffuseTexture.vScale = 10;

    ground.material = groundMat;
    ground.receiveShadows = true;

    // 4. Environment & Post-Processing
    scene.environmentIntensity = 0.6;
    scene.clearColor = new BABYLON.Color4(0.05, 0.05, 0.08, 1);

    // Subtle glow layer for engine parts
    const glowLayer = new BABYLON.GlowLayer("glow", scene);
    glowLayer.intensity = 0.5;


    // Variables

    // V8 Firing Order: 1-8-4-3-6-5-7-2 (classic cross-plane V8)
    // Converted to crankshaft angles (90° intervals)

    function resetSceneData() {
        cylinderSets.length = 0;
        initialPositions.clear();
        animatedMeshes.clear();
        if (currentModel) currentModel.dispose();
    }

    function initV8Hierarchy(meshes) {
        console.log(`🔧 V8 Hierarchy Init: ${meshes.length
            }

                meshes`);
        animatedMeshes.clear();

        // Nettoyer les meshes problématiques
        const meshesToRemove = [];
        const meshNames = new Map();

        meshes.forEach(mesh => {
            if (mesh.name === "__root__" || mesh.name.includes("skybox")) return;

            if (mesh.getBoundingInfo) {
                const size = mesh.getBoundingInfo().diagonalLength;

                if (size < 0.001) {
                    meshesToRemove.push(mesh);
                    return;
                }
            }

            const key = mesh.name + "_" + mesh.getAbsolutePosition().toString();

            if (meshNames.has(key)) {
                meshesToRemove.push(mesh);
                return;
            }

            meshNames.set(key, mesh);

            if (mesh.material) {
                mesh.material.backFaceCulling = false;
                mesh.material.sideOrientation = BABYLON.Material.DoubleSide;
            }
        });

        meshesToRemove.forEach(m => m.dispose());
        const activeMeshes = meshes.filter(m => !m.isDisposed());

        console.log(`✅ Active meshes: ${activeMeshes.length
            }

                `);

        // Identifier les animations (Inclusion de tous les nodes pour structure GLB)
        if (currentAnimationGroups.length > 0) {
            currentAnimationGroups.forEach(ag => {
                ag.targetedAnimations.forEach(ta => {
                    if (ta.target) {
                        animatedMeshes.add(ta.target.uniqueId);
                        // S'il y a un parent node node transform, on l'ajoute aussi
                        if (ta.target.parent) animatedMeshes.add(ta.target.parent.uniqueId);
                    }
                });
            });
        }

        console.log(`🔍 Détection terminée:`);

        console.log(` Pistons: ${cylinderSets.length
            }

                `);

        console.log(` Vilebrequin: ${crankshaftParts.length
            }

                `);

        console.log(` Arbre à cames: ${camshaftParts.length
            }

                `);

        if (cylinderSets.length === 0) {
            console.warn('⚠️ Aucun piston détecté! Noms de meshes:');

            meshes.slice(0, 20).forEach(m => console.log(` - ${m.name
                }

                        `));
        }

        // Sauvegarder positions initiales
        activeMeshes.forEach(mesh => {
            if (mesh.name === "__root__" || mesh.name.includes("skybox")) return;

            if (!initialPositions.has(mesh.uniqueId)) {
                const name = mesh.name.toLowerCase();
                let dir = new BABYLON.Vector3(0, 0, 0);
                const pos = mesh.getAbsolutePosition();

                // DÉMONTAGE SÉMANTIQUE (CAD Logic)
                if (name.includes("piston") || name.includes("cylinder") || name.includes("cylindre")) {
                    // Sortie selon l'angle du V (Z > 0 side vs Z < 0 side)
                    dir = new BABYLON.Vector3(0, 1, pos.z > 0 ? 1 : -1).normalize();
                } else if (name.includes("manifold") || name.includes("collecteur") || name.includes("head") || name.includes("culasse")) {
                    dir = new BABYLON.Vector3(0, 1.5, 0); // Vers le haut
                } else if (name.includes("crank") || name.includes("vilebrequin") || name.includes("pulley")) {
                    dir = new BABYLON.Vector3(1, 0, 0); // Vers l'avant
                } else if (name.includes("cam") || name.includes("gear")) {
                    dir = new BABYLON.Vector3(pos.x > 0 ? 1 : -1, 0.5, 0);
                } else {
                    // Fallback: éloignement simple mais structuré
                    dir = pos.subtract(BABYLON.Vector3.Zero()).normalize();
                    dir.x = Math.abs(dir.x) > 0.5 ? Math.sign(dir.x) : 0;
                    dir.y = Math.abs(dir.y) > 0.5 ? Math.sign(dir.y) : 0.5;
                    dir.z = Math.abs(dir.z) > 0.5 ? Math.sign(dir.z) : 0;
                }

                initialPositions.set(mesh.uniqueId, {
                    position: mesh.position.clone(),
                    rotation: (mesh.rotationQuaternion ? mesh.rotationQuaternion.toEulerAngles() : mesh.rotation.clone()),
                    direction: dir
                });
            }
        });

        // DÉTECTION DES 8 PISTONS (Version améliorée pour ce modèle spécifique)
        console.log(`🔍 Détection des composants V8 (Noms: Cylinder, NurbsPath, Circle)...`);

        // On cherche les cylindres qui bougent le plus en Y ou qui ont des noms spécifiques
        const pistons = activeMeshes.filter(m => {
            const name = m.name.toLowerCase();
            // Sur ce modèle, les pistons semblent s'appeler 'Cylinder' ou 'Circle'
            return (name.includes('cylinder') || name.includes('circle') || name.includes('piston')) && !name.includes('bolt') && !name.includes('nut') && !name.includes('spring');
        });

        console.log(`✓ ${pistons.length
            }

            pistons détectés:`, pistons.map(p => p.name));

        if (pistons.length >= 8) {
            // Trier les pistons par nom pour ordre cohérent
            pistons.sort((a, b) => a.name.localeCompare(b.name));

            // Séparer en deux bancs basé sur position Z
            const leftBank = [];
            const rightBank = [];

            pistons.slice(0, 8).forEach((piston, idx) => {
                const pos = piston.getAbsolutePosition();
                const bank = pos.z > 0 ? leftBank : rightBank;

                bank.push({
                    piston, idx
                });
            });

            console.log(` Banc gauche (Z>0): ${leftBank.length
                }

            pistons`);

            console.log(` Banc droit (Z<0): ${rightBank.length
                }

            pistons`);

            // Créer les 8 cylindres avec leur ordre d'allumage
            pistons.slice(0, 8).forEach((piston, idx) => {
                cylinderSets.push({
                    piston: piston,
                    rod: piston, // Le modèle GLB gère les bielles
                    cylIdx: idx + 1, // Numéro de cylindre (1-8)
                    bankAngle: piston.getAbsolutePosition().z > 0 ? 45 : -45, // Angle du V
                    cycleOffset: FiringOffsets[idx]
                });
            });

            console.log(`✓ ${cylinderSets.length
                }

            cylindres V8 configurés`);

            // Détecter le vilebrequin et l'arbre à cames (plus large sur les noms)
            const crankshaft = activeMeshes.find(m => (m.name.toLowerCase().includes('crank') || m.name.toLowerCase().includes('nurbspath_012')) && !m.name.includes('Sprocket'));
            const camshaft = activeMeshes.find(m => (m.name.toLowerCase().includes('cam') || m.name.toLowerCase().includes('gears_003')) && !m.name.includes('Sprocket'));

            if (crankshaft) {
                crankshaftParts.push(crankshaft);

                console.log(`✓ Vilebrequin détecté: ${crankshaft.name
                    }

                `);
            }

            if (camshaft) {
                camshaftParts.push(camshaft);

                console.log(`✓ Arbre à cames détecté: ${camshaft.name
                    }

                `);
            }
        }

        else {
            console.warn(`⚠️ Seulement ${pistons.length
                }

                pistons trouvés, attendu 8`);

            // Fallback: utiliser les meshes animés
            const animatedMeshList = [];

            if (currentAnimationGroups.length > 0) {
                currentAnimationGroups.forEach(ag => {
                    ag.targetedAnimations.forEach(ta => {
                        if (ta.target instanceof BABYLON.AbstractMesh && !animatedMeshList.includes(ta.target)) {
                            animatedMeshList.push(ta.target);
                        }
                    });
                });
            }

            // Créer 8 cylindres virtuels
            for (let i = 0; i < 8; i++) {
                const mesh = animatedMeshList[i % animatedMeshList.length] || activeMeshes[i];

                if (mesh) {
                    cylinderSets.push({
                        piston: mesh,
                        rod: mesh,
                        cylIdx: i + 1,
                        bankAngle: i < 4 ? 45 : -45,
                        cycleOffset: FiringOffsets[i]
                    });
                }
            }
        }

        // Améliorer les matériaux
        activeMeshes.forEach(m => {
            if (m.material && m.name !== "__root__") {
                if (m.material instanceof BABYLON.PBRMaterial || m.material instanceof BABYLON.PBRMetallicRoughnessMaterial) {
                    if (m.material.metallic === undefined) m.material.metallic = 0.9;
                    if (m.material.roughness === undefined) m.material.roughness = 0.25;
                }

                else {
                    const metal = new BABYLON.PBRMetallicRoughnessMaterial(m.name + "_pbr", scene);
                    metal.baseColor = m.material.diffuseColor || new BABYLON.Color3(0.7, 0.7, 0.75);
                    metal.metallic = 0.9;
                    metal.roughness = 0.25;
                    m.material = metal;
                }
            }
        });

        console.log(`🏁 V8 Init Complete: ${cylinderSets.length
            }

            cylindres`);
    }

    function loadV8Model() {
        console.log(`📦 Chargement du V8 Engine...`);
        resetSceneData();

        BABYLON.SceneLoader.ImportMesh("", "./models/", "animated_engine_v8.glb", scene,
            function (meshes, particleSystems, skeletons, animationGroups) {
                console.log(`✅ V8 chargé ! ${meshes.length
                    }

                        meshes, ${animationGroups.length
                    }

                        animations`);
                currentModel = meshes[0];



                // Scaling et positionnement
                currentModel.scaling.setAll(1.2);
                currentModel.position.y = -0.8;

                // Ajouter aux ombres
                meshes.forEach(m => {
                    if (m.name !== "__root__" && shadowGenerator) shadowGenerator.addShadowCaster(m);
                });

                animationGroups.forEach(ag => {
                    ag.stop();
                    ag.goToFrame(0); // Forcer l'assemblage immédiat
                });
                currentAnimationGroups = animationGroups;

                initV8Hierarchy(meshes);

                // --- INTERACTIVE LABELS & HIGHLIGHT SETUP ---
                // Execute AFTER model is loaded!
                try {
                    console.log("🎨 Initialisation du système d'interaction...");
                    var advancedTexture = BABYLON.GUI.AdvancedDynamicTexture.CreateFullscreenUI("UI");
                    // Highlight State & Global Map
                    let selectedMesh = null;
                    let originalMaterial = null;
                    let selectedLabel = null;

                    // Map: Mesh Unique ID -> Label UI Control
                    const activeLabels = new Map();

                    // --- CONFIG: PART INFO (LUDIC MODE) ---
                    // 1. Create the FLASH Highlight Material
                    const highlightMat = new BABYLON.StandardMaterial("activeMat", scene);
                    highlightMat.emissiveColor = new BABYLON.Color3(0, 3, 3); // SUPER BRIGHT Cyan (3x intensity)
                    highlightMat.diffuseColor = new BABYLON.Color3(0, 2, 2); // Bright diffuse
                    highlightMat.specularColor = new BABYLON.Color3(1, 1, 1); // White specular for shine
                    highlightMat.specularPower = 64; // Sharp highlights
                    highlightMat.disableLighting = false; // Enable lighting for better visibility
                    highlightMat.backFaceCulling = false;
                    highlightMat.alpha = 1.0; // Fully opaque

                    // 2. Global Input Handling
                    console.log("🖱️ Installation du gestionnaire de clics global...");
                    scene.onPointerObservable.add((pointerInfo) => {
                        if (pointerInfo.type === BABYLON.PointerEventTypes.POINTERDOWN) {
                            console.log("👆 CLIC DÉTECTÉ!", pointerInfo.pickInfo);
                            if (pointerInfo.pickInfo && pointerInfo.pickInfo.hit && pointerInfo.pickInfo.pickedMesh) {
                                let mesh = pointerInfo.pickInfo.pickedMesh;
                                console.log("✅ Mesh trouvé dans activeLabels:", mesh.name);

                                // ONLY COLOR PARTS THAT ARE IN partInfo
                                let info = partInfo[mesh.name];
                                if (!info) {
                                    console.log("⚠️ Pièce non définie dans partInfo, ignorée:", mesh.name);
                                    return; // Skip parts not in partInfo
                                }

                                let labelRect = activeLabels.get(mesh.uniqueId);

                                // Deselect Old
                                if (selectedMesh && selectedMesh !== mesh) {
                                    selectedMesh.material = originalMaterial;
                                    if (selectedLabel) selectedLabel.isVisible = false;
                                    selectedMesh = null;
                                    originalMaterial = null;
                                    selectedLabel = null;
                                }

                                // Toggle Current
                                if (selectedMesh === mesh) {
                                    mesh.material = originalMaterial;
                                    labelRect.isVisible = false;
                                    selectedMesh = null;
                                    originalMaterial = null;
                                    selectedLabel = null;
                                } else {
                                    selectedMesh = mesh;
                                    originalMaterial = mesh.material;
                                    selectedLabel = labelRect;

                                    // APPLY FLASH HIGHLIGHT
                                    let info = partInfo[mesh.name];
                                    let customColorHex = info ? info.color : null;
                                    // Default: NEON CYAN - multiply by 3 for flash effect!
                                    let baseColor = customColorHex ? BABYLON.Color3.FromHexString(customColorHex) : new BABYLON.Color3(0, 1, 1);
                                    let flashColor = baseColor.scale(3); // 3x brighter!

                                    highlightMat.emissiveColor = flashColor;
                                    highlightMat.diffuseColor = baseColor;
                                    mesh.material = highlightMat;

                                    labelRect.isVisible = true;

                                    console.log("✅ HIGHLIGHT APPLIED:", mesh.name, "Color:", customColorHex || "Cyan (default)");
                                    console.log("   Material:", mesh.material.name, "Emissive:", mesh.material.emissiveColor);
                                }
                            } else {
                                console.log("❌ Mesh PAS dans activeLabels:", mesh.name, "uniqueId:", mesh.uniqueId);
                            }
                        }
                    }
                    );
                    console.log("✅ Gestionnaire de clics installé!");

                    const createLabel = (mesh, name) => {
                        let info = partInfo[mesh.name];
                        let titleText = info ? info.name : ("ID: " + mesh.name);
                        let descText = info ? info.desc : "Interact with parts to learn more.";

                        var rect1 = new BABYLON.GUI.Rectangle();
                        rect1.width = "220px";
                        rect1.height = "100px";
                        rect1.cornerRadius = 10;
                        rect1.color = "white";
                        rect1.thickness = 1;
                        rect1.background = "rgba(0,0,0,0.85)";
                        advancedTexture.addControl(rect1);
                        rect1.linkWithMesh(mesh);
                        rect1.linkOffsetY = -80;
                        rect1.isVisible = false;

                        var panel = new BABYLON.GUI.StackPanel();
                        panel.isVertical = true;
                        rect1.addControl(panel);

                        var label = new BABYLON.GUI.TextBlock();
                        label.text = titleText;
                        label.color = "#00FFFF";
                        label.fontSize = 16;
                        label.fontWeight = "bold";
                        label.height = "30px";
                        panel.addControl(label);

                        var desc = new BABYLON.GUI.TextBlock();
                        desc.text = descText;
                        desc.color = "white";
                        desc.fontSize = 12;
                        desc.textWrapping = true;
                        desc.height = "60px";
                        desc.paddingLeft = "5px";
                        desc.paddingRight = "5px";
                        panel.addControl(desc);

                        activeLabels.set(mesh.uniqueId, rect1);

                        if (!mesh.actionManager) mesh.actionManager = new BABYLON.ActionManager(scene);
                        mesh.actionManager.registerAction(new BABYLON.ExecuteCodeAction(
                            BABYLON.ActionManager.OnPointerOverTrigger,
                            function () { canvas.style.cursor = "pointer"; }
                        ));
                        mesh.actionManager.registerAction(new BABYLON.ExecuteCodeAction(
                            BABYLON.ActionManager.OnPointerOutTrigger,
                            function () { canvas.style.cursor = "default"; }
                        ));
                    };

                    let allMeshes = currentModel.getChildMeshes();
                    console.log("🎯 Création des labels pour", allMeshes.length, "meshes...");
                    allMeshes.forEach(mesh => {
                        createLabel(mesh, mesh.name);
                    });
                    console.log("✅ Tous les labels créés! Total:", activeLabels.size);

                } catch (err) {
                    console.error("GUI Error:", err);
                }
            }

            ,
            null,
            function (scene, message, exception) {
                console.error(`❌ Erreur chargement V8:`, message, exception);
            });
    }

    loadV8Model();

    // UI Elements
    // explodeSlider replaced by throttleSlider
    const explodeVal = document.getElementById("explodeVal");
    const rpmValueDisplay = document.getElementById("rpmValue");
    const ignitionBtn = document.getElementById("ignitionBtn");
    const phaseText = document.getElementById("phaseText");
    const tempValueDisplay = document.getElementById("tempValue");
    const tachoCanvas = document.getElementById("tachoCanvas");
    const tachoCtx = tachoCanvas ? tachoCanvas.getContext("2d") : null;

    function updateTacho(currentRpm) {
        if (!tachoCanvas || !tachoCtx) return;

        // Optimized: Only resize if needed (prevents flickering)
        const targetW = tachoCanvas.offsetWidth * 2;
        const targetH = tachoCanvas.offsetHeight * 2;
        if (tachoCanvas.width !== targetW || tachoCanvas.height !== targetH) {
            tachoCanvas.width = targetW;
            tachoCanvas.height = targetH;
        }

        tachoCtx.clearRect(0, 0, tachoCanvas.width, tachoCanvas.height);

        const w = tachoCanvas.width;
        const h = tachoCanvas.height;
        const centerX = w / 2;
        const centerY = h / 2 + 40; // Ajusté pour éviter le clipping à 220px
        const radius = w * 0.38; // Légèrement réduit pour sécurité

        // Draw Background Arc
        tachoCtx.beginPath();
        tachoCtx.arc(centerX, centerY, radius, Math.PI * 0.8, Math.PI * 2.2);
        tachoCtx.lineWidth = 14;
        tachoCtx.strokeStyle = "rgba(255, 255, 255, 0.05)";
        tachoCtx.stroke();

        // Redline Arc (6k-7k)
        tachoCtx.beginPath();
        tachoCtx.arc(centerX, centerY, radius, Math.PI * (0.8 + 1.4 * 0.85), Math.PI * 2.2);
        tachoCtx.lineWidth = 16;
        tachoCtx.strokeStyle = "rgba(255, 0, 0, 0.4)";
        tachoCtx.stroke();

        // Value Arc
        // We add a tiny offset to percent to ensure visibility at very low RPM if desired,
        // but here we focus on precise mapping.
        const percent = Math.max(0.005, Math.min(currentRpm / 7000, 1.0));
        const endAngle = Math.PI * 0.8 + Math.PI * 1.4 * percent;

        const grad = tachoCtx.createLinearGradient(0, h, w, 0);
        grad.addColorStop(0, "#ff4444");
        grad.addColorStop(1, "#ff0000");

        tachoCtx.beginPath();
        tachoCtx.arc(centerX, centerY, radius, Math.PI * 0.8, endAngle);
        tachoCtx.lineWidth = 16;
        tachoCtx.lineCap = "round";
        tachoCtx.strokeStyle = grad;
        tachoCtx.shadowBlur = 20;
        tachoCtx.shadowColor = "rgba(255, 0, 0, 0.6)";
        tachoCtx.stroke();

        // --- INTERACTIVE TACHO (MOUSE CONTROL) ---
        let isDraggingTacho = false;

        if (tachoCanvas) {
            const updateThrottleFromMouse = (e) => {
                const rect = tachoCanvas.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const centerX = rect.width / 2;
                const centerY = rect.height / 2 + 30; // Matches draw offset roughly

                // Calculate Angle
                // Atan2 returns -PI to PI.
                // 0 is Right, PI is Left, -PI/2 is Top.
                let angle = Math.atan2(y - centerY, x - centerX);

                // Remap to 0-1 scale based on Gauge Arc (0.8 PI to 2.2 PI)
                // Start (Idle): 0.8 PI (approx 144 deg) -> Bottom Left
                // End (Redline): 2.2 PI (approx 396 deg) -> Bottom Right

                // Normalize angle logic is tricky because of the wrap at PI/-PI
                // Let's simple use X position for now as a linear scrub if angle is annoying?
                // No, let's try mapping.
                // Simpler: Just use Distance from Start Angle?

                // Let's use a SIMPLER approach: X-AXIS Slider logic on the canvas
                // Left side = Idle, Right side = Max.
                // It's more intuitive for "revving" with a mouse swipe.

                let val = (x / rect.width);
                // Clamp to 0-1
                if (val < 0) val = 0;
                if (val > 1) val = 1;

                // Apply to throttle
                throttle = val;
            };

            tachoCanvas.addEventListener("mousedown", (e) => {
                if (!isEngineRunning) return;
                isDraggingTacho = true;
                updateThrottleFromMouse(e);
            });

            window.addEventListener("mousemove", (e) => {
                if (isDraggingTacho) {
                    updateThrottleFromMouse(e);
                }
            });

            window.addEventListener("mouseup", () => {
                if (isDraggingTacho) {
                    isDraggingTacho = false;
                    // throttle = 0; // Release gas on mouse up // REMOVED: Keep throttle at last value (RPM hold behavior)
                }
            });
        }
        tachoCtx.shadowBlur = 0;
    }

    // --- INTERACTIVE TACHOMETER LOGIC ---
    let isTachoInteracting = false;
    const handleTachoInput = (e) => {
        if (!isEngineRunning || !tachoCanvas) return;
        const rect = tachoCanvas.getBoundingClientRect();
        const clientX = e.clientX || (e.touches && e.touches[0].clientX);
        const clientY = e.clientY || (e.touches && e.touches[0].clientY);
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        const centerX = tachoCanvas.offsetWidth / 2;
        const centerY = tachoCanvas.offsetHeight / 2 + 15;

        let angle = Math.atan2(y - centerY, x - centerX);

        // Convert to 0-2PI starting from right, matching canvas.arc
        if (angle < 0) angle += Math.PI * 2;

        // Map interaction to the specific 0.8PI - 2.2PI range
        let normAngle = angle;
        if (normAngle < Math.PI * 0.5) normAngle += Math.PI * 2; // Handle the gap wrap

        const start = Math.PI * 0.8;
        const end = Math.PI * 2.2;

        // Clamp to the arc range and set RPM
        if (normAngle >= start - 0.1 && normAngle <= end + 0.1) {
            const percent = Math.max(0, Math.min(1, (normAngle - start) / (end - start)));
            targetRpm = Math.max(0, Math.round(percent * 7000));

            // Prevent engine from stopping if user drags below idle while running
            if (isEngineRunning && targetRpm < 600) targetRpm = 600;
        }
    };

    if (tachoCanvas) {
        tachoCanvas.addEventListener('mousedown', (e) => { isTachoInteracting = true; handleTachoInput(e); });
        tachoCanvas.addEventListener('touchstart', (e) => { isTachoInteracting = true; handleTachoInput(e); }, { passive: false });
        window.addEventListener('mousemove', (e) => { if (isTachoInteracting) handleTachoInput(e); });
        window.addEventListener('touchmove', (e) => { if (isTachoInteracting) handleTachoInput(e); }, { passive: false });
        window.addEventListener('mouseup', () => isTachoInteracting = false);
        window.addEventListener('touchend', () => isTachoInteracting = false);
    }

    // --- VISUAL EFFECTS SYSTEM (POST-PROCESSING ONLY) ---
    // Le système de particules et de lumières dynamiques a été supprimé sur demande.

    const initVisualEffects = () => {
        // Post-Processing Cinematic
        cinematicPipeline = new BABYLON.DefaultRenderingPipeline("cinematic", true, scene, [scene.activeCamera]);
        cinematicPipeline.bloomEnabled = true;
        cinematicPipeline.bloomThreshold = 0.4;
        cinematicPipeline.bloomWeight = 0.6;
        cinematicPipeline.bloomKernel = 64;
        cinematicPipeline.chromaticAberrationEnabled = true;
        cinematicPipeline.chromaticAberration.aberrationAmount = 2.0;

        console.log("✨ Post-Processing Cinematic activé (Bloom + Chroma)");
    }

        ;

    const initAudio = () => {
        const statusDiv = document.getElementById("audioStatus");

        const log = (msg) => {
            console.log(`[V8] ${msg}`);
        };

        ;

        if (statusDiv) statusDiv.innerText = "AUDIO: STANDBY";
        log("Audio Init...");

        let isSynthesized = false;

        // RAW WebAudio: Teste si le matériel peut produire n'importe quoi (Anti-Lock)
        const playRawDiagnosticBeep = () => {
            try {
                log("🔊 Raw Diagnostic Beep...");
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                const ctx = new AudioCtx();
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                gain.gain.setValueAtTime(0.05, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
                osc.start();
                osc.stop(ctx.currentTime + 0.3);
                log("✅ Raw Beep Sent");
            }

            catch (e) {
                log("❌ Raw Beep Error: " + e.message);
            }
        }

            ;

        const checkAudioState = () => {
            const ae = BABYLON.Engine.audioEngine;

            if (ae && ae.audioContext) {
                const state = ae.audioContext.state;

                log(`State: ${state
                    }

                        `);

                if (state === 'suspended' || state === 'interrupted') {
                    ae.audioContext.resume().then(() => {
                        log("✅ Context Resumed");

                        if (statusDiv) {
                            statusDiv.innerText = isSynthesized ? "AUDIO: SYNTH" : "AUDIO: NOMINAL";
                            statusDiv.style.color = "#00ff00";
                        }
                    });
                }
            }

            else {
                log("⚠️ No AudioContext found");
            }
        }

            ;

        // SYNTH FALLBACK: Si le fichier externe est 404
        const initSynthesizedEngine = () => {
            if (engineSound) engineSound.dispose();
            log("🛠️ Mode Synthétiseur activé");
            isSynthesized = true;

            if (!BABYLON.Engine.audioEngine || !BABYLON.Engine.audioEngine.audioContext) {
                log("❌ Synth Fail: No Context");
                return;
            }

            const ctx = BABYLON.Engine.audioEngine.audioContext;
            const bufferSize = ctx.sampleRate * 2;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

            engineSound = new BABYLON.Sound("V8Synth", buffer, scene, () => {
                log("🔊 Synth engine ready");
                if (statusDiv) statusDiv.innerText = "AUDIO: SYNTH MODE";
                checkAudioState();
            }

                , {
                    loop: true, autoplay: false, volume: 0
                });
        }

            ;

        // SOUND LOADING avec Fallback
        const urls = ["https://assets.babylonjs.com/sound/babylonjs_v1_motor.wav",
            "https://www.babylonjs-playground.com/sounds/babylonjs_v1_motor.wav"
        ];

        const tryLoad = (idx) => {
            if (idx >= urls.length) {
                initSynthesizedEngine();
                return;
            }

            log("📡 Loading: " + urls[idx]);

            engineSound = new BABYLON.Sound("V8Sound", urls[idx], scene, () => {
                log("✅ WAV Loaded");
                if (statusDiv) statusDiv.innerText = "AUDIO: CHARGÉ";
                checkAudioState();
            }

                , {

                    loop: true, autoplay: false, volume: 0,
                    onLoadError: () => {
                        log("❌ Load Error: " + urls[idx]);
                        tryLoad(idx + 1);
                    }
                });
        }

            ;

        tryLoad(0);

        const unlockAction = () => {
            log("🔓 User Action (Unblock)");
            if (BABYLON.Engine.audioEngine) BABYLON.Engine.audioEngine.unlock();
            playRawDiagnosticBeep();
            checkAudioState();
        }

            ;

        window.addEventListener('click', unlockAction, {
            once: true
        });

        window.addEventListener('touchstart', unlockAction, {
            once: true
        });

        const testBtn = document.getElementById("testAudioBtn");

        if (testBtn) {
            testBtn.onclick = () => {
                log("🛠️ Manual Play Test");

                if (engineSound) {
                    if (BABYLON.Engine.audioEngine) BABYLON.Engine.audioEngine.unlock();
                    engineSound.setVolume(1.0);
                    engineSound.play();
                    testBtn.innerText = "🔔 PLAYING...";
                    setTimeout(() => testBtn.innerText = "🔔 TEST SON", 1000);
                }

                else {
                    log("❌ No Sound Object");
                }
            }

                ;
        }

        setInterval(checkAudioState, 5000);
    }

        ;

    // Initialiser les effets visuels
    setTimeout(() => {
        initVisualEffects();
        initExhaustSystems();
    }, 1000);

    // --- EXHAUST PARTICLE SYSTEMS ---
    let leftExhaust, rightExhaust;

    const initExhaustSystems = () => {
        const createSmoke = (name, position) => {
            const ps = new BABYLON.ParticleSystem(name, 2000, scene);
            ps.particleTexture = new BABYLON.Texture("https://www.babylonjs-playground.com/textures/flare.png", scene);

            // Position relative au modèle (Ajusté pour sortir des collecteurs)
            const emitter = new BABYLON.TransformNode(name + "_emitter", scene);
            emitter.position = position;
            if (currentModel) emitter.parent = currentModel;

            ps.emitter = emitter;
            ps.minEmitBox = new BABYLON.Vector3(-0.1, -0.1, -0.1);
            ps.maxEmitBox = new BABYLON.Vector3(0.1, 0.1, 0.1);

            ps.color1 = new BABYLON.Color4(0.8, 0.8, 0.8, 0.1); // Whiteish smoke start
            ps.color2 = new BABYLON.Color4(0.5, 0.5, 0.5, 0.05); // Gray mid
            ps.colorDead = new BABYLON.Color4(0, 0, 0, 0.0); // Invisible end

            ps.minSize = 0.1;
            ps.maxSize = 0.3;
            ps.minLifeTime = 0.5;
            ps.maxLifeTime = 1.5;

            ps.emitRate = 0; // Starts off
            ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;

            // Fizzy physics for pressure simulation
            ps.gravity = new BABYLON.Vector3(0, 0.5, 0); // Smoke rises
            ps.direction1 = new BABYLON.Vector3(-0.5, 0, 1); // Backwards/Out
            ps.direction2 = new BABYLON.Vector3(0.5, 0.5, 1);
            ps.minAngularSpeed = 0;
            ps.maxAngularSpeed = Math.PI;
            ps.minEmitPower = 1;
            ps.maxEmitPower = 3;
            ps.updateSpeed = 0.005;

            ps.start();
            return ps;
        };

        // WARNING: SMART DISCOVERY - INVERTED Z LOGIC + DEBUG MARKERS
        // We are looking for the HIGHEST Z value (Front/Back relative inverted)

        const candidates = scene.meshes.filter(m => {
            const name = m.name.toLowerCase();
            return (name.includes("manifold") || name.includes("collecteur") || name.includes("header") || name.includes("exhaust") || name.includes("pot") || name.includes("silencieux"))
                && m.getTotalVertices() > 50;
        });

        console.log("💨 Exhaust Candidates Found:", candidates.map(m => m.name));

        const processBank = (meshes, sideName) => {
            if (meshes.length === 0) return null;

            // Algorithm: Find the world corner with the HIGHEST Z value
            let bestMesh = meshes[0];
            let maxZ = -Infinity;
            let bestLocalPoint = new BABYLON.Vector3.Zero();

            meshes.forEach(m => {
                m.computeWorldMatrix(true);
                const bounds = m.getBoundingInfo().boundingBox;
                const worldMatrix = m.getWorldMatrix();
                const corners = bounds.vectorsWorld;

                corners.forEach(corner => {
                    if (corner.z > maxZ) {
                        maxZ = corner.z;
                        bestMesh = m;
                        const invMat = worldMatrix.clone().invert();
                        bestLocalPoint = BABYLON.Vector3.TransformCoordinates(corner, invMat);
                    }
                });
            });

            console.log(`✅ Best ${sideName} exhaust tip (Max Z: ${maxZ.toFixed(2)}): ${bestMesh.name}`);

            // Debug Marker REMOVED

            return createSmoke(sideName + "_exhaust", bestMesh, bestLocalPoint);
        };

        // Split by X axis
        const leftMeshes = candidates.filter(m => m.getBoundingInfo().boundingBox.centerWorld.x > 0);
        const rightMeshes = candidates.filter(m => m.getBoundingInfo().boundingBox.centerWorld.x < 0);

        leftExhaust = processBank(leftMeshes, "left");
        rightExhaust = processBank(rightMeshes, "right");

        // FALLBACK with Visual Debug
        if (!leftExhaust) {
            leftExhaust = createSmoke("left_fallback", currentModel, new BABYLON.Vector3(0.8, 0.5, 3.0));

        }
        if (!rightExhaust) {
            rightExhaust = createSmoke("right_fallback", currentModel, new BABYLON.Vector3(-0.8, 0.5, 3.0));

        }
    };

    // Event Listeners
    const presetBtns = document.querySelectorAll(".preset-btn");
    const enterBtn = document.getElementById("enterBtn");
    const landingOverlay = document.getElementById("landingOverlay");
    const uiContainer = document.getElementById("uiContainer");

    // KEYBOARD CONTROLS
    // Space: Throttle (Gas)
    // ArrowUp: Shift Up
    // ArrowDown: Shift Down

    window.addEventListener("keydown", (e) => {
        if (!isEngineRunning) return;

        if (e.code === "Space") {
            // GAS PEDAL: Ramp up throttle
            // We increase it incrementally or set to 1.0?
            // Let's set a target so the render loop smooths it
            throttle = 1.0;
        }

        // ARROW KEYS MOVED TO DEDICATED LISTENER TO FIX DOUBLE SHIFT
        // We handle them in the changeGear logic below, ensuring preventDefault()

    });

    window.addEventListener("keyup", (e) => {
        if (e.code === "Space") {
            // REMOVED: throttle = 0.0; // Keep throttle at last value (RPM hold behavior)
        }
    });

    // --- CINEMATIC ENTRANCE ---

    // GEARBOX & PHYSICS VARIABLES
    let currentGear = 0; // 0 = Neutral
    let currentSpeed = 0; // km/h
    // Tuning Ratios for realistic speeds at 6500 RPM (NORMAL CAR):
    // 1st: 3.5 -> ~50km/h
    // 2nd: 2.2 -> ~80km/h
    // 3rd: 1.5 -> ~115km/h
    // 4th: 1.1 -> ~155km/h
    // 5th: 0.85 -> ~200km/h
    // 6th: 0.70 -> ~240km/h (overdrive for highway cruising)
    // Ratios moved to js/config.js
    let isShifting = false;
    let lastShiftWasDown = false; // Track shift direction for clutch behavior
    let targetShiftRpm = -1; // For smooth transition

    // AUTOMATIC CLUTCH VARIABLES
    let clutchValue = 1.0; // 1.0 = Fully Engaged, 0.0 = Open
    let clutchMode = "AUTO"; // Manual overrides possible later
    let reEngageTimer = 0; // For smooth shift return

    // UI Elements
    const gearValueDisplay = document.getElementById("gearValue");
    const speedValueDisplay = document.getElementById("speedValue");
    const shiftUpBtn = document.getElementById("shiftUpBtn");
    const shiftDownBtn = document.getElementById("shiftDownBtn");

    // LOGIC: CHANGE GEAR
    const changeGear = (dir) => {
        if (!isEngineRunning || isShifting) return; // Prevent spam

        if (dir === 1 && currentGear < 6) {
            // UPSHIFT
            currentGear++;
            isShifting = true;
            clutchValue = 0.85; // Very minimal disengagement - almost imperceptible shift

            // Clutch kick effect REMOVED for smoothness
            // scene.activeCamera.target.y += 0.05;

            // Reset shift logic
            setTimeout(() => {
                isShifting = false;
                // Start smooth re-engagement
                reEngageTimer = 0.0;
                lastShiftWasDown = false; // Upshift uses fast engagement
            }, 800); // Extra long for ultra-smooth RPM drop

        } else if (dir === -1 && currentGear > 0) {
            // DOWNSHIFT
            currentGear--;
            isShifting = true;
            clutchValue = 0.85; // Very minimal disengagement - almost imperceptible shift


            // No instant rev-match blip - let clutch slip smoothly sync RPM
            // The slow clutch engagement will naturally bring RPM up progressively
            // scene.activeCamera.target.y -= 0.05; // REMOVED

            setTimeout(() => {
                isShifting = false;
                reEngageTimer = 0.0;
                lastShiftWasDown = true; // Mark for smoother re-engagement
            }, 400); // Automatic transmission: 400ms shift time
        }
        updateGearUI();
    };

    const updateGearUI = () => {
        gearValueDisplay.innerText = currentGear === 0 ? "N" : currentGear;
        gearValueDisplay.style.color = currentGear === 0 ? "var(--accent)" : "#fff";
    };

    // INPUTS
    shiftUpBtn.onclick = () => changeGear(1);
    shiftDownBtn.onclick = () => changeGear(-1);

    window.addEventListener("keydown", (e) => {
        if (e.key === "ArrowUp") {
            e.preventDefault(); // STOP CAMERA MOVEMENT
            changeGear(1);
        }
        else if (e.key === "ArrowDown") {
            e.preventDefault(); // STOP CAMERA MOVEMENT
            changeGear(-1);
        }
    });

    // 1. Setup Caméra de départ
    const introCam = camera;

    // CLEAN INPUT MANAGER: Remove default key monitoring to be safe
    introCam.keysUp = [];
    introCam.keysDown = [];
    introCam.keysLeft = [];
    introCam.keysRight = []; // Keep this line from original
    // NUCLEAR CAMERA LOCK: Completely remove keyboard control
    console.log("🔒 VERROUILLAGE CAMÉRA: Suppression des inputs clavier...");
    console.log("   Inputs avant:", introCam.inputs.attached);
    introCam.inputs.remove(introCam.inputs.attached.keyboard);
    console.log("   Inputs après:", introCam.inputs.attached);
    console.log("✅ Caméra verrouillée! Les flèches ne devraient plus bouger la caméra.");

    introCam.radius = 60;
    introCam.alpha = Math.PI / 4;
    introCam.beta = Math.PI / 2.2;
    introCam.setTarget(BABYLON.Vector3.Zero());

    // Forcer le détachement pour éviter les conflits pendant l'intro
    introCam.useAutoRotationBehavior = true;

    if (introCam.autoRotationBehavior) {
        introCam.autoRotationBehavior.idleRotationSpeed = 0.2;
    }

    introCam.detachControl();

    // 2. Fonction d'entrée Premium
    enterBtn.onclick = () => {
        try {
            console.log("🚀 Entrée déclenchée...");

            // a. Cacher l'overlay immédiatement pour réactivité
            landingOverlay.classList.add("hidden");

            // b. Reset Mécanique
            explodeFactor = 0;
            if (explodeVal) explodeVal.innerText = "0%";

            // c. Audio context (Safe unlock)
            try {
                if (BABYLON.Engine.audioEngine) BABYLON.Engine.audioEngine.unlock();
                else if (engine.audioEngine) engine.audioEngine.unlock();
            }

            catch (e) {
                console.warn("Audio unlock failed:", e);
            }

            // DÉMARRER LE SON
            if (engineSound) {
                try {
                    if (engineSound.isPaused) engineSound.play();
                    else if (!engineSound.isPlaying) engineSound.play();
                }

                catch (e) {
                    console.warn("Sound play failed:", e);
                }
            }

            // d. Animation Bloom Pulse
            if (cinematicPipeline) {
                BABYLON.Animation.CreateAndStartAnimation("bloomPulse", cinematicPipeline, "bloomWeight", 60, 30, cinematicPipeline.bloomWeight, 3.0, 0, null, () => {
                    BABYLON.Animation.CreateAndStartAnimation("bloomSettle", cinematicPipeline, "bloomWeight", 60, 60, 3.0, 0.6, 0);
                });
            }

            // e. Animation Caméra "Spiral Plunge" & Scale Up
            introCam.useAutoRotationBehavior = false;
            const zoomEase = new BABYLON.BackEase(0.3);
            zoomEase.setEasingMode(BABYLON.EasingFunction.EASINGMODE_EASEOUT);
            const orbitEase = new BABYLON.CubicEase();
            orbitEase.setEasingMode(BABYLON.EasingFunction.EASINGMODE_EASEINOUT);

            // Position initiale pour l'animation
            if (currentModel) {
                currentModel.scaling.setAll(0.01);
            }
            const currentRadius = introCam.radius;

            BABYLON.Animation.CreateAndStartAnimation("camAlpha", introCam, "alpha", 60, 150, introCam.alpha, introCam.alpha - Math.PI, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT, orbitEase);
            BABYLON.Animation.CreateAndStartAnimation("camRadius", introCam, "radius", 60, 150, currentRadius, 4.5, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT, zoomEase);

            if (currentModel) {
                BABYLON.Animation.CreateAndStartAnimation("modelScale", currentModel, "scaling", 60, 150, new BABYLON.Vector3(0.01, 0.01, 0.01), new BABYLON.Vector3(1.2, 1.2, 1.2), BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT, zoomEase);
            }

            BABYLON.Animation.CreateAndStartAnimation("camBeta", introCam, "beta", 60, 150, introCam.beta, Math.PI / 2.5, BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT, orbitEase, () => {
                // Allumage UI et contrôles
                if (uiContainer) uiContainer.classList.add("visible");
                introCam.attachControl(canvas, true);

                // ENGINE STAYS OFF BY DEFAULT
                rpm = 0;
                targetRpm = 0;
                isEngineRunning = false;
                ignitionBtn.classList.remove("active");
                phaseText.innerText = "READY FOR SCAN";
                phaseText.style.color = "var(--accent)";
                console.log("🔭 Moteur initialisé au repos. Exploration active.");
            });
        }

        catch (err) {
            console.error("Critical error in entrance sequence:", err);
            // Fallback absolute pour ne pas bloquer l'utilisateur
            landingOverlay.style.display = "none";
            uiContainer.classList.add("visible");
            introCam.attachControl(canvas, true);
        }
    }

        ;

    // THROTTLE SLIDER CONTROL
    const throttleSlider = document.getElementById("throttleSlider");
    const throttleVal = document.getElementById("throttleVal");

    if (throttleSlider) {
        throttleSlider.oninput = (e) => {
            throttle = e.target.value / 100; // 0.0 to 1.0
            if (throttleVal) throttleVal.innerText = e.target.value + "%";
        };
    }

    // --- NEW IGNITION SYSTEM ---
    let isCranking = false;
    let crankingTimer = 0;

    ignitionBtn.onclick = () => {
        if (!isEngineRunning && !isCranking) {
            // START SEQUENCE: CRANKING
            isCranking = true;
            ignitionBtn.classList.add("active");
            phaseText.innerText = "CRANKING...";
            phaseText.style.color = "var(--accent)";

            // Simulation du démarreur (jitter)
            crankingTimer = 0;
            const crankingInterval = setInterval(() => {
                if (!isCranking) {
                    clearInterval(crankingInterval);
                    return;
                }
                // RPM fluctue entre 180 et 250 (Moins aléatoire, plus "mécanique")
                targetRpm = 180 + Math.random() * 70;
                crankingTimer += 100;

                if (crankingTimer > 1500) { // Shorter crank time (1.5s)
                    clearInterval(crankingInterval);
                    fireUp();
                }
            }, 80); // Faster updates for smoother jitter

        } else if (isEngineRunning) {
            // STOP SEQUENCE
            isEngineRunning = false;
            isCranking = false;
            ignitionBtn.classList.remove("active");
            targetRpm = 0;
            phaseText.innerText = "SHUTTING DOWN";
            phaseText.style.color = "#666";
        }
    };

    function fireUp() {
        isCranking = false;
        isEngineRunning = true;

        // Flare-up: Burst de démarrage (Direct Force)
        rpm = 2500; // Force RPM high initially
        targetRpm = 800; // Reset target for Idle
        throttle = 0.0; // Reset throttle to 0 (Idle control handles the rest)

        phaseText.innerText = "IGNITION FLARE";

        // Flash visuel (Bloom spike)
        if (cinematicPipeline) {
            const originalBloom = cinematicPipeline.bloomWeight;
            BABYLON.Animation.CreateAndStartAnimation("fireFlash", cinematicPipeline, "bloomWeight", 60, 15, originalBloom, 4.0, 0, null, () => {
                BABYLON.Animation.CreateAndStartAnimation("fireSettle", cinematicPipeline, "bloomWeight", 60, 45, 4.0, 0.6, 0);
            });
        }

        // Settle to Idle
        setTimeout(() => {
            if (isEngineRunning) {
                targetRpm = 800;
                phaseText.innerText = "V8 IDLE";
                phaseText.style.color = "#fff";
                console.log("🏁 Moteur stabilisé au ralenti.");
            }
        }, 1500);
    }

    ;



    ;

    // NEW PHYSICS STATE
    let throttle = 0.0; // 0.0 to 1.0 (Controlled by preset buttons or keys)
    // Ensure strict zero init
    throttle = 0.0;

    // Override preset buttons to set THROTTLE instead of RPM
    presetBtns.forEach(btn => {
        btn.onclick = () => {
            if (!isEngineRunning) return;
            const rpmReq = parseInt(btn.getAttribute("data-rpm"));
            // Convert requested RPM to approximate throttle for "N" mode
            throttle = rpmReq / 7000;
            targetRpm = rpmReq; // Keep for N mode reference
        };
    });

    scene.onBeforeRenderObservable.add(() => {
        const dt = engine.getDeltaTime() / 1000;

        // --- LOGIQUE MOTEUR & PHYSIQUE (Rendering Loop) ---
        // --- LOGIQUE MOTEUR & PHYSIQUE (Rendering Loop) ---
        if (isEngineRunning || isCranking) {

            // AUTO-LIFT LOGIC (Throttle Cut on Shift)
            let effectiveThrottle = throttle;
            if (isShifting) effectiveThrottle = 0.0;

            // 0. CRANKING PHASES
            if (isCranking) {
                rpm = targetRpm + (Math.random() * 50 - 25);
            }
            else if (currentGear === 0) {
                // 1. NEUTRAL (Free Revving)
                // RPM follows Throttle directly with some inertia
                let minRpm = 800;
                let maxRpm = 6500; // NORMAL CAR (not race car!)
                let targetEngineRpm = Math.max(minRpm, effectiveThrottle * maxRpm);
                let inertia = 6.0;

                rpm += (targetEngineRpm - rpm) * inertia * dt;

                // Coasting Physics (No engine connection)
                currentSpeed -= currentSpeed * 0.005; // Drag
                currentSpeed -= 5.0 * dt; // Rolling resistance
                if (currentSpeed < 0) currentSpeed = 0;
            }
            else {
                // 2. IN GEAR: TORQUE CONVERTER / CLUTCH SLIP SIMULATION
                // ---------------------------------------------------------
                // Decoupled Physics: Engine and Wheels are separate masses connected by a "clutch"

                // A. Calculate Transmission Speed (RPM equivalent at the wheels)
                const ratio = gearRatios[currentGear]; // Ex: 2.28
                // Inverse of the speed->rpm formula: Speed = RPM / (Ratio * 45) -> RPM = Speed * Ratio * 45
                const conversionFactor = 45.0;
                const transmissionRpm = currentSpeed * ratio * conversionFactor;

                // B. Engine Torque Generation (Source)
                // Torque Curve Simulation: Peak torque around 4500-5500 RPM
                // Base torque from Throttle
                let torqueCurve = 1.0;
                if (rpm < 1000) torqueCurve = 0.6; // Weak at low RPM
                else if (rpm < 4000) torqueCurve = 0.8 + (rpm - 1000) / 3000 * 0.2; // Building up
                else if (rpm < 6000) torqueCurve = 1.0; // Peak
                else torqueCurve = 1.0 - (rpm - 6000) / 1500; // Drop off

                const maxTorque = 600.0; // Newton-meters (approx)
                let engineTorque = effectiveThrottle * maxTorque * torqueCurve;

                // Idle Control: ALWAYS inject enough torque to maintain idle if RPM drops
                if (rpm < 850 && isEngineRunning) {
                    const idleAssist = (850 - rpm) * 2.0;
                    // Only apply idle assist if throttle is low (don't fight the user)
                    if (effectiveThrottle < 0.1) engineTorque += idleAssist;
                }

                // Rev Limiter Cut
                if (rpm > 7300) engineTorque = -100;

                // Internal Engine Friction (Pumping losses + Friction)
                // Near-zero friction for maximum coasting inertia
                const engineFriction = (rpm * rpm) / 5000000; // Absolute minimum
                engineTorque -= engineFriction;


                // C. Clutch / Torque Converter Physics (Coupling)
                // This calculates the force transferred between Engine and Transmission
                const rpmDiff = rpm - transmissionRpm;

                // Coupling Stiffness: How "hard" the clutch grabs. 
                // Lower = Loose (Slushbox), Higher = Direct (Race clutch)
                // We make it dynamic: Low RPM diff = Lockup, High RPM diff = Slip
                let couplingCoeff = 0.35; // Base slip

                // --- AUTOMATIC CLUTCH LOGIC ---

                // 1. Anti-Stall / Idle Declutch / Anti-Creep
                // If RPM is low and we are stopped, open clutch to prevent stall AND creep
                // Fix for unwanted acceleration: If throttle is minimal (< 0.05), force clutch open below 10km/h
                if (currentSpeed < 10 && throttle < 0.05) {
                    // Rapid disengage to 0
                    clutchValue -= dt * 10.0;
                }

                // 2. Launch Control (Progressive Engagement)
                // If we are giving gas but moving slow, slip the clutch based on RPM
                // This mimics a driver slowly releasing clutch as RPM rises
                else if (currentSpeed < 30 && currentGear > 0 && !isShifting) {
                    // Target Clutch based on RPM (Engagement curve)
                    // Engage starts at 1000, full at 3000
                    let rpmTargetClutch = (rpm - 1000) / 2000;
                    if (rpmTargetClutch < 0) rpmTargetClutch = 0;
                    if (rpmTargetClutch > 1) rpmTargetClutch = 1;

                    // Move physical clutch towards target
                    if (clutchValue < rpmTargetClutch) clutchValue += dt * 2.0; // Slow engage
                    else clutchValue = rpmTargetClutch; // Direct map if high
                }

                // 3. Shift Re-engagement (After shift is done)
                else if (!isShifting && clutchValue < 1.0) {
                    // Adjust engagement speed based on shift type
                    // Automatic transmission style: very slow, smooth engagement
                    // Different speeds: upshifts need to be even slower for smooth RPM drop
                    // Upshifts need much slower engagement for smooth RPM drop
                    const engageSpeed = lastShiftWasDown ? 0.1 : 0.06; // Upshift slower but responsive
                    clutchValue += dt * engageSpeed;
                }

                // Clamp Clutch
                if (clutchValue < 0) clutchValue = 0;
                if (clutchValue > 1) clutchValue = 1;

                // APPLY CLUTCH TO COUPLING
                // If clutch is 0, coupling is 0 (No torque transfer)
                couplingCoeff *= clutchValue;

                // -------------------------------

                // Torque Transfer (Load)
                // If RPM > TransRPM: Engine pushes car (Positive Load on Engine, Positive Force on Car)
                // If RPM < TransRPM: Car pushes engine (Engine Brake) (Negative Load, Negative Force)
                let transferTorque = rpmDiff * couplingCoeff;

                // Smooth engine braking: Reduce coupling when decelerating (throttle off)
                // This prevents harsh jerks when lifting off the gas
                if (effectiveThrottle < 0.1 && rpmDiff < 0) {
                    // Engine braking scenario - reduce coupling by 85% for very smooth deceleration
                    transferTorque *= 0.15;
                }

                // Clamp transfer torque (Clutch limit) to allow burnout/slip
                const maxClutchTorque = 800;
                if (transferTorque > maxClutchTorque) transferTorque = maxClutchTorque;
                if (transferTorque < -maxClutchTorque) transferTorque = -maxClutchTorque;


                // D. Apply Forces

                // 1. Update Engine RPM (F = ma, Torque = Inertia * AngularAccel)
                // torqueNet = engineTorque - transferTorque
                // Progressive inertia: Slightly harder to rev at high RPM
                // Very subtle effect to allow reaching 210 km/h while feeling realistic
                const baseInertia = 0.8;
                const rpmInertiaFactor = 1.0 + (rpm / 7000) * 0.3; // Only 1.3x harder at redline
                const engineInertia = baseInertia * rpmInertiaFactor;

                const rpmChange = (engineTorque - transferTorque) / engineInertia * dt * 50;
                // *50 is an arbitrary scaling factor to make units feel right in Hz

                rpm += rpmChange;

                // 2. Update Car Speed (F = ma)
                // Force at wheels = TransferTorque * GearRatio * FinalDrive / TireRadius ... simplified
                // We just take TransferTorque * Ratio and scale it.

                const driveForce = transferTorque * ratio;

                // Resistances (Drag, Rolling)
                const dragCoeff = 0.0015; // Halved for better coasting
                const rollingRes = 0.05; // Near-zero rolling resistance
                const aeroDrag = currentSpeed * currentSpeed * dragCoeff;

                const netVehicleForce = driveForce - aeroDrag - rollingRes;
                const vehicleMass = 2500; // kg - Increased for realistic acceleration in high gears

                // Acceleration = Force / Mass
                const speedChange = (netVehicleForce / vehicleMass) * dt * 200;
                // *200 scaling to match game unit scale

                currentSpeed += speedChange;

                // Safety Clamps
                if (rpm < 0) rpm = 0;
                if (currentSpeed < 0) currentSpeed = 0;

                // Stall logic: If RPM gets crushed too low despite idle assist
                if (rpm < 300 && isEngineRunning) {
                    // Engine stumbles but tries to live
                    // rpm = 300; 
                    // Optional: kill engine?
                }
            }

            // Rev Limiter
            if (rpm > 7200) rpm = 7150 + Math.random() * 100;
            if (rpm < 800 && isEngineRunning) rpm = 800 + (Math.random() * 20); // Idle

            // 2. UI UPDATES
            if (rpmValueDisplay) rpmValueDisplay.innerText = Math.round(rpm);
            if (speedValueDisplay) speedValueDisplay.innerText = Math.round(currentSpeed);
            updateTacho(rpm);


            // 3. THERMAL SIMULATION (Balanced)
            const idleHeat = 0.3;
            const loadHeat = Math.pow(rpm / 7000, 2) * 1.2;
            engineTemp += (idleHeat + loadHeat) * dt * 3;

            // 4. EXHAUST & VISUALS (Corrected)
            if (leftExhaust && rightExhaust) {
                const flowRate = Math.max(0.1, rpm / 50); // Min flow always
                const pressure = 1 + (rpm / 2000);

                leftExhaust.emitRate = flowRate;
                rightExhaust.emitRate = flowRate;
                leftExhaust.minEmitPower = pressure;
                leftExhaust.maxEmitPower = pressure * 1.5;
                rightExhaust.minEmitPower = pressure;
                rightExhaust.maxEmitPower = pressure * 1.5;
            }

            // Camera Shake
            if (rpm > 1000) {
                const shake = (rpm / 7000) * 0.015;
                scene.activeCamera.target.x += (Math.random() - 0.5) * shake;
                scene.activeCamera.target.y += (Math.random() - 0.5) * shake;
            }

        } // End isEngineRunning
        else {
            // SHUTDOWN PHYSICS (Momentum decay)
            if (rpm > 0 || currentSpeed > 0) {
                // Engine resistance
                rpm -= 500 * dt;
                if (rpm < 0) rpm = 0;

                // Rolling resistance
                currentSpeed -= 5.0 * dt;
                if (currentSpeed < 0) currentSpeed = 0;

                // UI Update during shutdown
                if (rpmValueDisplay) rpmValueDisplay.innerText = Math.round(rpm);
                if (speedValueDisplay) speedValueDisplay.innerText = Math.round(currentSpeed);
                updateTacho(rpm);
            }
        }

        // ANIMATION CYCLE (Always update pos even if engine off to avoid jump)
        if (rpm > 0) {
            currentAngle += (rpm / 60) * 360 * dt;
            currentAngle %= 720;
        }

        // Simulation de refroidissement (Airflow / Radiateur simulé)
        const coolingFactor = 0.05 + (rpm / 7000) * 0.05;
        engineTemp -= (engineTemp - ambientTemp) * coolingFactor * dt;

        // Thermal Glow for core mechanical heart (Pistons, Rods, Crankshaft)
        const hasHeat = engineTemp > 40;
        if (hasHeat) {
            const heatIntensity = Math.min((engineTemp - 40) / 45, 3.5);
            const heatColor = new BABYLON.Color3(heatIntensity, heatIntensity * 0.1, 0);

            scene.meshes.forEach(m => {
                if (!m.material || m.name === "__root__" || m.name.includes("skybox")) return;
                const name = m.name.toLowerCase();

                // STRICT FILTER: Exhaust, Connecting Rod, Crankshaft, Piston, Engine Block ONLY
                if (name.includes("piston") || name.includes("cylinder") || name.includes("cylindre") ||
                    name.includes("rod") || name.includes("bielle") || name.includes("conn_rod") ||
                    name.includes("crank") || name.includes("vilebrequin") ||
                    name.includes("exhaust") || name.includes("echappement") ||
                    name.includes("bloc") || name.includes("block") || name.includes("cube")) {

                    m.material.emissiveColor = heatColor;
                } else {
                    // Ensure everything else is cold
                    m.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
                }
            });
        }
        else {
            scene.meshes.forEach(m => {
                if (m.material) {
                    m.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
                }
            });
        }

        // UI Stats Update
        if (tempValueDisplay) {
            tempValueDisplay.innerText = engineTemp.toFixed(1) + "°C";
            tempValueDisplay.style.color = engineTemp > 95 ? "var(--accent)" : "#eee";
        }

        if (rpm > 0 || isUserScrubbing) {
            const phase = (currentAngle % 720);

            // Firing logic
            let firingCylinder = 0;
            for (let i = 0; i < 8; i++) {
                const cylAngle = (currentAngle + FiringOffsets[i]) % 720;
                if (cylAngle >= 360 && cylAngle < 540) {
                    firingCylinder = V8FiringOrder[i];
                    break;
                }
            }

            if (phase < 180) phaseText.innerText = "INTAKE";
            else if (phase < 360) phaseText.innerText = "COMPRESSION";
            else if (phase < 540) phaseText.innerText = "POWER (CYL " + firingCylinder + ")";
            else phaseText.innerText = "EXHAUST";
        } else {
            phaseText.innerText = "ENGINE STANDBY";
        }

        // Animation GLB - On l'exécute toujours pour maintenir l'état (assemblé à 0)
        if (currentAnimationGroups.length > 0) {
            currentAnimationGroups.forEach(ag => {
                const start = animationStartFrame;
                const end = animationLoopFrame;
                const range = end - start;

                const ratio = (currentAngle % 720) / 720;
                const targetFrame = ag.from + start + (range * ratio);

                if (!ag.isPlaying) ag.play(true);
                ag.pause();
                ag.goToFrame(targetFrame);
            });
        }

        // Explosion mécanique - MACHINE À ÉTATS (Stabilité Absolue)
        if (explorerState === 'ANIMATING') {
            const lerpSpeed = 0.1;
            const diff = targetExplodeFactor - explodeFactor;

            if (Math.abs(diff) < 0.001) {
                explodeFactor = targetExplodeFactor; // Snap
                explorerState = 'IDLE'; // Sortie d'état d'animation -> Relâchement total
            } else {
                explodeFactor += diff * lerpSpeed;
            }
        }

        // Suivi dynamique de la caméra (CONTINU et FLUIDE) - Indépendant de l'état d'animation
        // REMOVED: explorerModal reference (modal deleted)
        if (trackedMesh) {
            const center = trackedMesh.getBoundingInfo().boundingBox.centerWorld;
            const lerpSpeed = 0.05;
            scene.activeCamera.target.x += (center.x - scene.activeCamera.target.x) * lerpSpeed;
            scene.activeCamera.target.y += (center.y - scene.activeCamera.target.y) * lerpSpeed;
            scene.activeCamera.target.z += (center.z - scene.activeCamera.target.z) * lerpSpeed;
        }

        // Throttle Slider Sync (Reverse: throttle -> Slider)
        // If throttle changes from other inputs (presets, tacho), update slider
        if (throttleSlider && Math.abs(throttleSlider.value / 100 - throttle) > 0.01) {
            throttleSlider.value = Math.round(throttle * 100);
            if (throttleVal) throttleVal.innerText = throttleSlider.value + "%";
        }

        scene.meshes.forEach(mesh => {
            const initial = initialPositions.get(mesh.uniqueId);

            if (initial && mesh.name !== "__root__") {
                // INCREASED EXPLOSION SPACING: Multiply by 3 for more dramatic effect
                const explosionOffset = initial.direction.scale(explodeFactor * 3);

                // FIX INFINITE DRIFT: Only strictly animated meshes use additive logic.
                // Children of animated meshes MUST use copyFrom(initial) to reset their local position.
                const isAnimated = animatedMeshes.has(mesh.uniqueId);

                if (!isAnimated) {
                    mesh.position.copyFrom(initial.position).addInPlace(explosionOffset);
                }
                else {
                    // For TRULY animated parts (Pistons, Crank), we add offset to the current animation frame position
                    mesh.position.addInPlace(explosionOffset);
                }
            }
        });
    });

    return scene;
}

    ;

const scene = createScene();
engine.runRenderLoop(() => scene.render());
window.onresize = () => engine.resize();

// === SYSTÈME D'ANNOTATIONS 2D ===
const tooltip = document.getElementById('partTooltip');

const partDatabase = {
    'piston': {
        name: 'Piston V8 (Piston)',
        function: 'Compresses fuel mixture and transfers combustion force',
        specs: 'Forged Aluminum Alloy | Ø96mm | Hypereutectic'
    },
    'crankshaft': {
        name: 'Vilebrequin (Crankshaft)',
        function: 'Converts reciprocating motion into rotational output',
        specs: '4340 Forged Steel | Cross-plane architecture'
    },
    'camshaft': {
        name: 'Arbre à cames (Camshaft)',
        function: 'Controls intake and exhaust valve timing',
        specs: 'High-lift profile | Hydraulic lifters'
    },
    'sprocket': {
        name: 'Pignon de distribution (Timing Gear)',
        function: 'Syncs crankshaft and camshaft rotation',
        specs: 'Hardened Steel | 2:1 Ratio'
    },
    'manifold': {
        name: 'Collecteur (Manifold)',
        function: 'Directs intake air or exhaust gases',
        specs: 'Cast Iron / TIG Welded Steel'
    },
    'cylinder_head': {
        name: 'Culasse (Cylinder Head)',
        function: 'Houses valves and combustion chamber',
        specs: 'Multi-valve / High-flow ports'
    },
    'block': {
        name: 'Bloc Moteur (Engine Block)',
        function: 'Main structural frame housing the combustion',
        specs: 'Siamese Bore | Cast iron / Aluminum'
    },
    'bielle': {
        name: 'Bielle (Connecting Rod)',
        function: 'Links piston to crankshaft',
        specs: 'I-Beam Forged Steel'
    },
    'rod': {
        name: 'Bielle (Connecting Rod)',
        function: 'Links piston to crankshaft',
        specs: 'I-Beam Forged Steel'
    },
    'valve': {
        name: 'Soupape (Valve)',
        function: 'Controls gas flow in/out of cylinder',
        specs: 'Sodium-cooled exhaust | Titanium intake'
    },
    'spring': {
        name: 'Ressort de soupape (Valve Spring)',
        function: 'Returns valve to closed position',
        specs: 'High-performance dual springs'
    },
    'alternator': {
        name: 'Alternateur (Alternator)',
        function: 'Generates electrical power for the system',
        specs: 'Brushless | 140 Amp output'
    },
    'pulley': {
        name: 'Poulie (Pulley)',
        function: 'Transfers belt power to accessories',
        specs: 'Lightweight Billet Aluminum'
    }
};

;

let currentHoveredMesh = null;

canvas.addEventListener('mousemove', (evt) => {
    const pickResult = scene.pick(scene.pointerX, scene.pointerY);

    if (pickResult.hit && pickResult.pickedMesh && pickResult.pickedMesh.name !== '__root__') {
        const meshName = pickResult.pickedMesh.name.toLowerCase();

        let partInfo = null;

        for (const [key, info] of Object.entries(partDatabase)) {
            if (meshName.includes(key)) {
                partInfo = info;
                break;
            }
        }

        if (!partInfo) {
            partInfo = {
                name: pickResult.pickedMesh.name,
                function: "Composant du moteur V8",
                specs: "Mesh ID: " + pickResult.pickedMesh.uniqueId
            }

                ;
        }

        if (currentHoveredMesh !== pickResult.pickedMesh) {
            currentHoveredMesh = pickResult.pickedMesh;

            tooltip.querySelector('.part-name').textContent = partInfo.name;
            tooltip.querySelector('.part-function').textContent = partInfo.function;
            tooltip.querySelector('.part-specs').textContent = partInfo.specs + " | ID: " + currentHoveredMesh.uniqueId;

            tooltip.style.left = (evt.clientX + 20) + 'px';
            tooltip.style.top = (evt.clientY + 20) + 'px';
            tooltip.classList.add('visible');
        }
    }

    else {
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

// --- EXPLORER BUTTON: TOGGLE EXPLOSION ---
// --- EXPLORER BUTTON: TOGGLE EXPLOSION ---
const debugPartsBtn = document.getElementById("debugPartsBtn");
let isExploded = false;

console.log("🔍 Bouton Explorer trouvé:", debugPartsBtn);

if (debugPartsBtn) {
    debugPartsBtn.addEventListener("click", () => {
        console.log("🔥 BOUTON CLIQUÉ! État actuel:", isExploded);

        // Toggle explosion state
        isExploded = !isExploded;
        const targetValue = isExploded ? 100 : 0;

        console.log("🎯 Nouvelle cible:", targetValue);

        // CRITICAL: Set explorerState to ANIMATING to trigger explosion logic!
        explorerState = 'ANIMATING';

        // Set target explosion factor directly
        targetExplodeFactor = targetValue / 100;

        // No slider to update anymore for explosion

        console.log("✅ explorerState:", explorerState, "targetExplodeFactor:", targetExplodeFactor);

        // Update button text
        debugPartsBtn.textContent = isExploded ? "🔧 REMONTER MOTEUR" : "🔍 EXPLORER PIÈCES";
    });
} else {
    console.error("❌ Bouton debugPartsBtn introuvable!");
}

// Engine running loop
engine.runRenderLoop(() => {
    scene.render();
});

