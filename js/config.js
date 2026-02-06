// --- CONFIGURATION ---

// V8 Firing Order: 1-8-4-3-6-5-7-2 (classic cross-plane V8)
// Converted to crankshaft angles (90° intervals)
const V8FiringOrder = [1, 8, 4, 3, 6, 5, 7, 2];
const FiringOffsets = [0, 630, 270, 450, 540, 90, 360, 180]; // Angles pour chaque cylindre

// Paramètres mécaniques du V8 (en unités du modèle)
const STROKE = 0.4; // Course du piston (amplitude du mouvement)
const CONNECTING_ROD_LENGTH = 0.6; // Longueur de la bielle

// GEARBOX & PHYSICS
// Recalculated ratios for realistic RPM at speed:
// Target: 6th gear @ 130 km/h = 2500 RPM
// Neutral: 0
// 1st: 2.15 -> ~50km/h @ 6500 RPM
// 2nd: 1.35 -> ~80km/h @ 6500 RPM
// 3rd: 0.92 -> ~115km/h @ 6500 RPM
// 4th: 0.68 -> ~155km/h @ 6500 RPM
// 5th: 0.52 -> ~200km/h @ 6500 RPM
// 6th: 0.43 -> 2500 RPM @ 130 km/h (realistic highway cruising)
const gearRatios = [0, 2.15, 1.35, 0.92, 0.68, 0.52, 0.43];
const finalDrive = 3.5;
const tireCircumference = 2.0;

// V8 Parts Info (Ludic Mode)
const partInfo = {
    // Bloc moteur
    "Cube_116_0": { name: "Bloc Moteur", desc: "Structure principale du moteur V8", color: "#FF0000" },

    // Admission
    "Plane_014_32_0": { name: "Admission Gauche", desc: "Collecteur d'admission côté gauche", color: "#00FF00" },
    "Plane_002_122_0": { name: "Admission Droite", desc: "Collecteur d'admission côté droit", color: "#00FF00" },

    // Échappement
    "Plane_006_174_0": { name: "Échappement Gauche", desc: "Collecteur d'échappement côté gauche", color: "#FF6600" },
    "Plane_013_40_0": { name: "Échappement Droit", desc: "Collecteur d'échappement côté droit", color: "#FF6600" },

    // Distribution
    "Plane_023_14_0": { name: "Courroie de Distribution", desc: "Entraîne les arbres à cames", color: "#FFFF00" },

    // Carter
    "Plane_011_182_0": { name: "Carter d'Huile", desc: "Réservoir d'huile moteur", color: "#0088FF" },

    // Vilebrequin
    "Cylinder_004_78_0": { name: "Vilebrequin", desc: "Transforme le mouvement linéaire en rotation", color: "#FF00FF" },

    // Arbres à cames
    "Cylinder_025_12_0": { name: "Arbre à Cames Gauche", desc: "Contrôle l'ouverture des soupapes", color: "#00FFFF" },
    "Cylinder_18_0": { name: "Arbre à Cames Droit", desc: "Contrôle l'ouverture des soupapes", color: "#00FFFF" },

    // Bougies d'allumage
    "Cube_030_66_0": { name: "Bougie 1", desc: "Allumage du mélange air-carburant", color: "#FFFFFF" },
    "Cube_029_52_0": { name: "Bougie 2", desc: "Allumage du mélange air-carburant", color: "#FFFFFF" },
    "Cube_028_28_0": { name: "Bougie 3", desc: "Allumage du mélange air-carburant", color: "#FFFFFF" },
    "Cube_027_44_0": { name: "Bougie 4", desc: "Allumage du mélange air-carburant", color: "#FFFFFF" },
    "Cube_018_120_0": { name: "Bougie 5", desc: "Allumage du mélange air-carburant", color: "#FFFFFF" },
    "Cube_020_118_0": { name: "Bougie 6", desc: "Allumage du mélange air-carburant", color: "#FFFFFF" },
    "Cube_022_92_0": { name: "Bougie 7", desc: "Allumage du mélange air-carburant", color: "#FFFFFF" },
    "Cube_024_98_0": { name: "Bougie 8", desc: "Allumage du mélange air-carburant", color: "#FFFFFF" },

    // Cylindres
    "Cylinder_023_164_0": { name: "Cylindre 1", desc: "Chambre de combustion", color: "#FF4444" },
    "Cylinder_012_130_0": { name: "Cylindre 2", desc: "Chambre de combustion", color: "#FF4444" },
    "Cylinder_009_124_0": { name: "Cylindre 3", desc: "Chambre de combustion", color: "#FF4444" },
    "Cylinder_016_70_0": { name: "Cylindre 4", desc: "Chambre de combustion", color: "#FF4444" },
    "Cylinder_020_156_0": { name: "Cylindre 5", desc: "Chambre de combustion", color: "#FF4444" },
    "Cylinder_017_160_0": { name: "Cylindre 6", desc: "Chambre de combustion", color: "#FF4444" },
    "Cylinder_006_140_0": { name: "Cylindre 7", desc: "Chambre de combustion", color: "#FF4444" },
    "Cylinder_002_126_0": { name: "Cylindre 8", desc: "Chambre de combustion", color: "#FF4444" },

    // Cache culbuteur
    "Plane_008_168_0": { name: "Cache Culbuteur Gauche", desc: "Protection des culbuteurs", color: "#888888" },
    "Plane_012_186_0": { name: "Cache Culbuteur Droit", desc: "Protection des culbuteurs", color: "#888888" },

    // Galets tendeurs
    "Gear_003_22_0": { name: "Galet Tendeur 1", desc: "Maintient la tension de la courroie", color: "#FFAA00" },
    "Gear_002_166_0": { name: "Galet Tendeur 2", desc: "Maintient la tension de la courroie", color: "#FFAA00" },

    // Poulie et ventilateur
    "Circle_002_20_0": { name: "Poulie de Ventilateur", desc: "Entraîne le ventilateur", color: "#00AAFF" },
    "Circle_032_172_0": { name: "Ventilateur", desc: "Refroidissement du moteur", color: "#00DDFF" },

    // Carter de courroie
    "Circle_031_180_0": { name: "Carter de Courroie 1", desc: "Protection de la courroie", color: "#666666" },
    "Circle_030_178_0": { name: "Carter de Courroie 2", desc: "Protection de la courroie", color: "#666666" },

    // Injecteurs
    "Cylinder_037_170_0": { name: "Injecteur 1", desc: "Injection de carburant", color: "#00FF88" },
    "Cylinder_036_82_0": { name: "Injecteur 2", desc: "Injection de carburant", color: "#00FF88" },
    "Cylinder_035_88_0": { name: "Injecteur 3", desc: "Injection de carburant", color: "#00FF88" },
    "Cylinder_034_106_0": { name: "Injecteur 4", desc: "Injection de carburant", color: "#00FF88" },
    "Cylinder_039_34_0": { name: "Injecteur 5", desc: "Injection de carburant", color: "#00FF88" },
    "Cylinder_040_38_0": { name: "Injecteur 6", desc: "Injection de carburant", color: "#00FF88" },
    "Cylinder_041_56_0": { name: "Injecteur 7", desc: "Injection de carburant", color: "#00FF88" },
    "Cylinder_045_68_0": { name: "Injecteur 8", desc: "Injection de carburant", color: "#00FF88" },

    // Bielles
    "Cylinder_022_158_0": { name: "Bielle 1", desc: "Relie le piston au vilebrequin", color: "#FF88FF" },
    "Cylinder_011_136_0": { name: "Bielle 2", desc: "Relie le piston au vilebrequin", color: "#FF88FF" },
    "Cylinder_015_150_0": { name: "Bielle 3", desc: "Relie le piston au vilebrequin", color: "#FF88FF" },
    "Cylinder_005_144_0": { name: "Bielle 4", desc: "Relie le piston au vilebrequin", color: "#FF88FF" },
    "Cylinder_019_152_0": { name: "Bielle 5", desc: "Relie le piston au vilebrequin", color: "#FF88FF" },
    "Cylinder_008_132_0": { name: "Bielle 6", desc: "Relie le piston au vilebrequin", color: "#FF88FF" },
    "Cylinder_014_74_0": { name: "Bielle 7", desc: "Relie le piston au vilebrequin", color: "#FF88FF" },
    "Cylinder_001_72_0": { name: "Bielle 8", desc: "Relie le piston au vilebrequin", color: "#FF88FF" },

    // Pistons
    "Cylinder_003_134_0": { name: "Piston 1", desc: "Comprime le mélange air-carburant", color: "#FFFF88" },
    "Cylinder_007_138_0": { name: "Piston 2", desc: "Comprime le mélange air-carburant", color: "#FFFF88" },
    "Cylinder_018_148_0": { name: "Piston 3", desc: "Comprime le mélange air-carburant", color: "#FFFF88" },
    "Cylinder_021_154_0": { name: "Piston 4", desc: "Comprime le mélange air-carburant", color: "#FFFF88" },
    "Cylinder_024_162_0": { name: "Piston 5", desc: "Comprime le mélange air-carburant", color: "#FFFF88" },
    "Cylinder_013_128_0": { name: "Piston 6", desc: "Comprime le mélange air-carburant", color: "#FFFF88" },
    "Cylinder_010_142_0": { name: "Piston 7", desc: "Comprime le mélange air-carburant", color: "#FFFF88" },
    "Cylinder_028_76_0": { name: "Piston 8", desc: "Comprime le mélange air-carburant", color: "#FFFF88" },
};
