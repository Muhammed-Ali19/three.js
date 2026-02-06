export function initV8Hierarchy(meshes) {
    console.log(`🔧 V8 Hierarchy Init: ${meshes.length} meshes`);

    // Reset Globals accessed by this module
    window.animatedMeshes.clear();
    window.cylinderSets.length = 0;
    window.crankshaftParts.length = 0;
    window.camshaftParts.length = 0;

    const FiringOffsets = [0, 90, 180, 270, 360, 450, 540, 630]; // Fallback if needed

    // Logic to identify components
    meshes.forEach(mesh => {
        if (mesh.name === "__root__" || mesh.name.includes("skybox")) return;

        const name = mesh.name.toLowerCase();

        // Piston/Cylinder detection
        if ((name.includes('cylinder') || name.includes('circle') || name.includes('piston')) && !name.includes('bolt') && !name.includes('nut') && !name.includes('spring')) {
            // ... (rest of hierarchical detection)
        }
    });

    // Save Initial Positions
    meshes.forEach(mesh => {
        if (mesh.name === "__root__" || mesh.name.includes("skybox")) return;

        if (!window.initialPositions.has(mesh.uniqueId)) {
            const name = mesh.name.toLowerCase();
            let dir = new BABYLON.Vector3(0, 0, 0);
            const pos = mesh.getAbsolutePosition();

            if (name.includes("piston") || name.includes("cylinder")) {
                dir = new BABYLON.Vector3(0, 1, pos.z > 0 ? 1 : -1).normalize();
            } else if (name.includes("manifold") || name.includes("head")) {
                dir = new BABYLON.Vector3(0, 1.5, 0);
            } else if (name.includes("crank") || name.includes("pulley")) {
                dir = new BABYLON.Vector3(1, 0, 0);
            } else {
                dir = pos.subtract(BABYLON.Vector3.Zero()).normalize();
            }

            window.initialPositions.set(mesh.uniqueId, {
                position: mesh.position.clone(),
                direction: dir
            });
        }
    });

    // Detect Animations
    const groups = window.currentAnimationGroups;
    if (groups && groups.length > 0) {
        groups.forEach(ag => {
            ag.targetedAnimations.forEach(ta => {
                if (ta.target) {
                    window.animatedMeshes.add(ta.target.uniqueId);
                    if (ta.target.parent) window.animatedMeshes.add(ta.target.parent.uniqueId);
                }
            });
        });
    }

    // Identify Crank/Cam/Pistons specifically for the simulation sync
    const pistons = meshes.filter(m => {
        const name = m.name.toLowerCase();
        return (name.includes('cylinder') || name.includes('circle') || name.includes('piston')) && !name.includes('bolt') && !name.includes('nut') && !name.includes('spring');
    });

    if (pistons.length >= 8) {
        pistons.sort((a, b) => a.name.localeCompare(b.name));
        pistons.slice(0, 8).forEach((piston, idx) => {
            window.cylinderSets.push({
                piston: piston,
                idx: idx + 1,
                cycleOffset: [0, 630, 270, 450, 540, 90, 360, 180][idx] || 0
            });
        });
    }

    const crankshaft = meshes.find(m => (m.name.toLowerCase().includes('crank') || m.name.toLowerCase().includes('nurbspath_012')) && !m.name.includes('Sprocket'));
    if (crankshaft) window.crankshaftParts.push(crankshaft);
}
