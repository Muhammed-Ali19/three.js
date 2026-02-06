export function updatePhysicsSimulation(params) {
    const { GameState, dt, gearRatios, scene } = params;

    if (GameState.isEngineRunning || GameState.isCranking) {
        let effectiveThrottle = GameState.throttle;
        if (GameState.isShifting) effectiveThrottle = 0.0;

        if (GameState.isCranking) {
            GameState.rpm = GameState.targetRpm + (Math.random() * 50 - 25);
        } else if (GameState.currentGear === 0) {
            // Neutral
            let minRpm = 800;
            let maxRpm = 6500;
            let targetEngineRpm = Math.max(minRpm, effectiveThrottle * maxRpm);
            let inertia = 6.0;
            GameState.rpm += (targetEngineRpm - GameState.rpm) * inertia * dt;

            // Coasting
            GameState.currentSpeed -= GameState.currentSpeed * 0.005;
            GameState.currentSpeed -= 5.0 * dt;
            if (GameState.currentSpeed < 0) GameState.currentSpeed = 0;
        } else {
            // In Gear
            const ratio = gearRatios[GameState.currentGear];
            if (!ratio) {
                console.error("Undefined gear ratio for gear " + GameState.currentGear);
                GameState.currentGear = 0;
                return;
            }
            const transmissionRpm = GameState.currentSpeed * ratio * 45.0;

            // Torque
            let torqueCurve = 1.0;
            if (GameState.rpm < 1000) torqueCurve = 0.6;
            else if (GameState.rpm < 4000) torqueCurve = 0.8 + (GameState.rpm - 1000) / 3000 * 0.2;
            else if (GameState.rpm < 6000) torqueCurve = 1.0;
            else torqueCurve = 1.0 - (GameState.rpm - 6000) / 1500;

            let engineTorque = effectiveThrottle * 600.0 * torqueCurve;
            if (GameState.rpm < 850 && GameState.isEngineRunning && effectiveThrottle < 0.1) {
                engineTorque += (850 - GameState.rpm) * 2.0;
            }
            if (GameState.rpm > 7300) engineTorque = -100;
            engineTorque -= (GameState.rpm * GameState.rpm) / 5000000;

            // Clutch
            const rpmDiff = GameState.rpm - transmissionRpm;
            let couplingCoeff = 0.35;

            if (GameState.currentSpeed < 10 && GameState.throttle < 0.05) {
                GameState.clutchValue -= dt * 10.0;
            } else if (GameState.currentSpeed < 30 && GameState.currentGear > 0 && !GameState.isShifting) {
                let rpmTargetClutch = (GameState.rpm - 1000) / 2000;
                GameState.clutchValue += (Math.max(0, Math.min(1, rpmTargetClutch)) - GameState.clutchValue) * dt * 2.0;
            } else if (!GameState.isShifting && GameState.clutchValue < 1.0) {
                GameState.clutchValue += dt * (GameState.lastShiftWasDown ? 0.1 : 0.06);
            }
            GameState.clutchValue = Math.max(0, Math.min(1, GameState.clutchValue));
            couplingCoeff *= GameState.clutchValue;

            let transferTorque = rpmDiff * couplingCoeff;
            if (effectiveThrottle < 0.1 && rpmDiff < 0) transferTorque *= 0.15;

            transferTorque = Math.max(-800, Math.min(800, transferTorque));

            // Forces
            const engineInertia = 0.8 * (1.0 + (GameState.rpm / 7000) * 0.3);
            GameState.rpm += (engineTorque - transferTorque) / engineInertia * dt * 50;

            const driveForce = transferTorque * ratio;
            const aeroDrag = GameState.currentSpeed * GameState.currentSpeed * 0.0015;
            GameState.currentSpeed += ((driveForce - aeroDrag - 0.05) / 2500) * dt * 200;

            if (GameState.rpm < 0) GameState.rpm = 0;
            if (GameState.currentSpeed < 0) GameState.currentSpeed = 0;
        }

        if (GameState.rpm > 7200) GameState.rpm = 7150 + Math.random() * 100;
        if (GameState.rpm < 800 && GameState.isEngineRunning) GameState.rpm = 800 + (Math.random() * 20);

        // Heat
        GameState.engineTemp += (0.3 + Math.pow(GameState.rpm / 7000, 2) * 1.2) * dt * 3;
    } else {
        if (GameState.rpm > 0) GameState.rpm -= 500 * dt;
        if (GameState.rpm < 0) GameState.rpm = 0;
        if (GameState.currentSpeed > 0) GameState.currentSpeed -= 5.0 * dt;
        if (GameState.currentSpeed < 0) GameState.currentSpeed = 0;
    }
    GameState.engineTemp -= (GameState.engineTemp - GameState.ambientTemp) * 0.05 * dt;
}
