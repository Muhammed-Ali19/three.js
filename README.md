# V8 Engine Core - Alpha Simulation

A high-fidelity, real-time 3D V8 engine simulation built with **Babylon.js**. This project features a modular architecture, realistic physics, and interactive component discovery.

![Engine Preview](https://github.com/user-attachments/assets/v8_preview_placeholder)

## 🚀 Key Features

- **Modular Orchestration**: Refactored architecture for scalability and clean code separation.
- **Dynamic Physics**: Realistic RPM response, gear-dependent torque curves, and 6-speed transmission simulation.
- **Interactive Discovery**: 
  - **Learning Scan**: Click on any engine part to focus the camera and see its technical utility.
  - **Component Explorer**: Blow apart the engine to visualize internal components like pistons, crankshaft, and camshafts.
- **Visual Excellence**:
  - **Premium UI**: Modern digital-sport tachometer (Porshe style).
  - **Thermal Glow**: Components heat up dynamically based on RPM and load.
  - **Exhaust Particles**: Real-time exhaust smoke synchronization.
- **Mechanical Realism**: 4-stroke cycle visualization (Intake, Compression, Power, Exhaust) with synchronized valve and piston movement.

## 🛠 Technology Stack

- **Core**: Vanilla JavaScript (ES6 Modules)
- **3D Engine**: [Babylon.js](https://www.babylonjs.com/)
- **Visuals**: GLB 3D Models, PBR Materials, Bloom Post-processing.
- **Styling**: Vanilla CSS with futuristic dark aesthetic.

## 📂 Project Structure

```text
├── index.html          # Entry point (Landing redirect)
├── v8.html             # Main simulation page
├── css/
│   └── style.css       # Premium UI styles
├── js/
│   ├── main.js             # Orchestrator (Central GameState)
│   ├── scene-setup.js      # Lighting, Camera, Environment
│   ├── ui-manager.js       # Tacho, Tooltips, Labels
│   ├── input-manager.js    # Keyboard & Pointer controls
│   ├── intro-sequence.js   # Cinematic intro animations
│   ├── visual-effects.js   # Post-processing & Bloom
│   └── config.js           # Constants & Part Data
├── codeIa/
│   ├── v8-hierarchy.js     # Part identification logic
│   ├── physics-simulation.js# Engine physics (Torque/RPM)
│   ├── engine-animation.js # GLB sync & Thermal effects
│   └── exhaust-system.js   # Particle systems
└── models/
    └── animated_engine_v8.glb # 3D Model Asset
```

## 🎮 Controls

- **[Space]**: Throttle (Accelerate)
- **[Arrow Up]**: Shift Up
- **[Arrow Down]**: Shift Down
- **[Mouse Click]**: Focus on part / View technical info
- **[ENGINE Button]**: Start / Stop ignition

## 🔧 Installation & Usage

1. Clone the repository.
2. Serve the directory using a local web server (e.g., Live Server, Python HTTP server).
3. Open `index.html` in a modern browser.

---
*Created as part of the V8 Performance Digital Twin Project.*
