import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// ============================================================
// TEXTURE URLs (Free - Solar System Scope, CC BY 4.0)
// Source: https://www.solarsystemscope.com/textures/
// ============================================================
const TEXTURES = {
    sun:          'https://www.solarsystemscope.com/textures/download/2k_sun.jpg',
    mercury:      'https://www.solarsystemscope.com/textures/download/2k_mercury.jpg',
    venus:        'https://www.solarsystemscope.com/textures/download/2k_venus_surface.jpg',
    earth:        'https://www.solarsystemscope.com/textures/download/2k_earth_daymap.jpg',
    earthClouds:  'https://www.solarsystemscope.com/textures/download/2k_earth_clouds.jpg',
    earthNight:   'https://www.solarsystemscope.com/textures/download/2k_earth_nightmap.jpg',
    mars:         'https://www.solarsystemscope.com/textures/download/2k_mars.jpg',
    jupiter:      'https://www.solarsystemscope.com/textures/download/2k_jupiter.jpg',
    saturn:       'https://www.solarsystemscope.com/textures/download/2k_saturn.jpg',
    saturnRing:   'https://www.solarsystemscope.com/textures/download/2k_saturn_ring_alpha.png',
    uranus:       'https://www.solarsystemscope.com/textures/download/2k_uranus.jpg',
    neptune:      'https://www.solarsystemscope.com/textures/download/2k_neptune.jpg',
    moon:         'https://www.solarsystemscope.com/textures/download/2k_moon.jpg',
    stars:        'https://www.solarsystemscope.com/textures/download/2k_stars_milky_way.jpg',
};

// ============================================================
// PLANET DATA
// ============================================================
const planetsData = [
    { name: "Mercury", size: 0.6,  texture: TEXTURES.mercury, distance: 12,  speed: 0.04,   moons: 0,  distAU: 0.39, desc: "The smallest planet and closest to the Sun. Its surface is covered in craters and extreme temperature swings." },
    { name: "Venus",   size: 0.95, texture: TEXTURES.venus,   distance: 18,  speed: 0.025,  moons: 0,  distAU: 0.72, desc: "Earth's 'evil twin' — shrouded in thick sulfuric acid clouds with surface temps hot enough to melt lead." },
    { name: "Earth",   size: 1.0,  texture: TEXTURES.earth,   distance: 25,  speed: 0.02,   moons: 1,  distAU: 1.00, desc: "Our home — the only known world harboring life. Liquid water, plate tectonics, and a magnetic shield make it unique." },
    { name: "Mars",    size: 0.75, texture: TEXTURES.mars,    distance: 34,  speed: 0.015,  moons: 2,  distAU: 1.52, desc: "The Red Planet — home to Olympus Mons (the tallest volcano) and Valles Marineris (the largest canyon) in the solar system." },
    { name: "Jupiter", size: 3.0,  texture: TEXTURES.jupiter, distance: 50,  speed: 0.008,  moons: 95, distAU: 5.20, desc: "The king of planets — a gas giant with a storm (the Great Red Spot) that has raged for centuries." },
    { name: "Saturn",  size: 2.5,  texture: TEXTURES.saturn,  distance: 68,  speed: 0.006,  moons: 146,distAU: 9.54, desc: "Famous for its spectacular ring system made of ice and rock. So light it could float in water (if you had a big enough tub)." },
    { name: "Uranus",  size: 1.6,  texture: TEXTURES.uranus,  distance: 82,  speed: 0.004,  moons: 28, distAU: 19.2, desc: "The 'sideways planet' — tilted 98° on its axis, it essentially rolls around the Sun. An ice giant with a faint ring system." },
    { name: "Neptune", size: 1.5,  texture: TEXTURES.neptune, distance: 96,  speed: 0.003,  moons: 16, distAU: 30.1, desc: "The windiest planet — supersonic storms rage at over 2,000 km/h. A deep blue ice giant at the edge of our solar system." }
];

// Planet glow colors for atmosphere effect
const glowColors = {
    Mercury: new THREE.Color(0.6, 0.6, 0.6),
    Venus:   new THREE.Color(1.0, 0.85, 0.5),
    Earth:   new THREE.Color(0.3, 0.6, 1.0),
    Mars:    new THREE.Color(1.0, 0.4, 0.2),
    Jupiter: new THREE.Color(0.9, 0.7, 0.5),
    Saturn:  new THREE.Color(0.9, 0.8, 0.6),
    Uranus:  new THREE.Color(0.5, 0.8, 0.9),
    Neptune: new THREE.Color(0.3, 0.4, 1.0)
};

// ============================================================
// GLOBALS
// ============================================================
let scene, camera, renderer, controls, composer;
let sun, sunGlow;
const planets = [];
let speedMultiplier = 1;
let raycaster, mouse;
let clock = new THREE.Clock();
let frameCount = 0, lastFpsTime = 0;
const textureLoader = new THREE.TextureLoader();

// Loading manager to track texture loading
const loadingManager = new THREE.LoadingManager();
let totalItems = 0, loadedItems = 0;

loadingManager.onStart = (url, itemsLoaded, itemsTotal) => {
    totalItems = itemsTotal;
};
loadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
    loadedItems = itemsLoaded;
    const pct = Math.round((itemsLoaded / itemsTotal) * 100);
    const loadingText = document.querySelector('.loading-text');
    if (loadingText) loadingText.textContent = `LOADING ${pct}%`;
};
loadingManager.onLoad = () => {
    setTimeout(() => {
        const ls = document.getElementById('loading-screen');
        if (ls) {
            ls.classList.add('fade-out');
            setTimeout(() => ls.remove(), 800);
        }
    }, 400);
};

const texLoader = new THREE.TextureLoader(loadingManager);

// ============================================================
// ATMOSPHERE GLOW SHADER
// ============================================================
const glowVertexShader = `
    varying vec3 vNormal;
    void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;
const glowFragmentShader = `
    uniform vec3 uColor;
    uniform float uIntensity;
    varying vec3 vNormal;
    void main() {
        float intensity = pow(0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0) * uIntensity;
        gl_FragColor = vec4(uColor, intensity);
    }
`;

// ============================================================
// INIT
// ============================================================
function init() {
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000005, 0.0015);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 2000);
    camera.position.set(0, 50, 100);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.getElementById('canvas-container').appendChild(renderer.domElement);

    // Post-processing (Bloom)
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        1.2, 0.4, 0.85
    );
    composer.addPass(bloomPass);

    // Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 10;
    controls.maxDistance = 300;

    // Lights
    const sunLight = new THREE.PointLight(0xffeedd, 2.5, 500);
    sunLight.position.set(0, 0, 0);
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x111122, 0.4));

    createSkybox();
    createSun();
    createPlanets();
    buildPlanetNav();

    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    // Events
    window.addEventListener('resize', onWindowResize);
    window.addEventListener('pointerdown', onPointerDown);

    const slider = document.getElementById('speed-slider');
    slider.addEventListener('input', (e) => {
        speedMultiplier = parseFloat(e.target.value);
        document.getElementById('speed-display').textContent = speedMultiplier.toFixed(1) + '×';
    });

    document.getElementById('close-info').addEventListener('click', () => {
        document.getElementById('planet-info').classList.add('hidden');
        document.querySelectorAll('.planet-nav-item').forEach(i => i.classList.remove('active'));
    });

    animate();
}

// ============================================================
// SKYBOX — Milky Way background sphere
// ============================================================
function createSkybox() {
    const geo = new THREE.SphereGeometry(900, 64, 64);
    const mat = new THREE.MeshBasicMaterial({
        map: texLoader.load(TEXTURES.stars),
        side: THREE.BackSide,
        depthWrite: false,
    });
    const skybox = new THREE.Mesh(geo, mat);
    scene.add(skybox);
}

// ============================================================
// SUN — Real texture + glow + corona
// ============================================================
function createSun() {
    const geo = new THREE.IcosahedronGeometry(5, 12);
    const mat = new THREE.MeshBasicMaterial({
        map: texLoader.load(TEXTURES.sun),
        emissive: new THREE.Color(0xffff99),
        emissiveIntensity: 1.5,
    });
    sun = new THREE.Mesh(geo, mat);
    scene.add(sun);

    // Sun glow (outer halo)
    const glowGeo = new THREE.SphereGeometry(8, 32, 32);
    const glowMat = new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(1.0, 0.6, 0.1) },
            uIntensity: { value: 1.8 }
        },
        vertexShader: glowVertexShader,
        fragmentShader: glowFragmentShader,
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    sunGlow = new THREE.Mesh(glowGeo, glowMat);
    scene.add(sunGlow);

    // Corona particles
    const coronaCount = 1500;
    const coronaGeo = new THREE.BufferGeometry();
    const coronaVerts = [];
    for (let i = 0; i < coronaCount; i++) {
        const r = 5.2 + Math.random() * 4;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        coronaVerts.push(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.sin(phi) * Math.sin(theta),
            r * Math.cos(phi)
        );
    }
    coronaGeo.setAttribute('position', new THREE.Float32BufferAttribute(coronaVerts, 3));
    const coronaMat = new THREE.PointsMaterial({
        color: 0xFFAA44,
        size: 0.15,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    sun.add(new THREE.Points(coronaGeo, coronaMat));
}

// ============================================================
// PLANETS — Real textures + atmosphere + rings + clouds + moon
// ============================================================
function createPlanets() {
    planetsData.forEach((data, index) => {
        // Planet mesh with real texture
        const geo = new THREE.SphereGeometry(data.size, 128, 128);
        const mat = new THREE.MeshStandardMaterial({
            map: texLoader.load(data.texture),
            roughness: 0.9,
            metalness: 0.0,
            clearcoat: 0.25,
            clearcoatRoughness: 0.15,
            reflectivity: 0.2,
            sheen: 0.2
});
        const planetMesh = new THREE.Mesh(geo, mat);
        planetMesh.userData.planet = data;
        // Atmosphere glow
        const atmGeo = new THREE.SphereGeometry(data.size * 1.25, 32, 32);
        const atmMat = new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: glowColors[data.name] || new THREE.Color(0.5, 0.5, 0.5) },
                uIntensity: { value: 1.2 }
            },
            vertexShader: glowVertexShader,
            fragmentShader: glowFragmentShader,
            transparent: true,
            side: THREE.BackSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        planetMesh.add(new THREE.Mesh(atmGeo, atmMat));

        // Orbit system
        const orbitSystem = new THREE.Object3D();
        orbitSystem.add(planetMesh);
        planetMesh.position.x = data.distance;

        // Orbit ring (line)
        const curve = new THREE.EllipseCurve(0, 0, data.distance, data.distance, 0, Math.PI * 2, false, 0);
        const points = curve.getPoints(256);
        const orbitGeo = new THREE.BufferGeometry().setFromPoints(points);
        const orbitMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06 });
        const orbitLine = new THREE.Line(orbitGeo, orbitMat);
        orbitLine.rotation.x = Math.PI / 2;
        scene.add(orbitLine);

        // ── EARTH SPECIAL: Clouds layer + Moon ──
        if (data.name === "Earth") {
            // Cloud layer
            const cloudGeo = new THREE.SphereGeometry(data.size * 1.02, 64, 64);
            const cloudMat = new THREE.MeshStandardMaterial({
                map: texLoader.load(TEXTURES.earthClouds),
                transparent: true,
                opacity: 0.35,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const clouds = new THREE.Mesh(cloudGeo, cloudMat);
            planetMesh.add(clouds);
            planetMesh.userData.clouds = clouds;

            // Night lights (additive layer)
            const nightGeo = new THREE.SphereGeometry(data.size * 1.001, 64, 64);
            const nightMat = new THREE.MeshBasicMaterial({
                map: texLoader.load(TEXTURES.earthNight),
                blending: THREE.AdditiveBlending,
                transparent: true,
                opacity: 0.4,
                depthWrite: false,
            });
            planetMesh.add(new THREE.Mesh(nightGeo, nightMat));

            // Moon
            const moonGeo = new THREE.SphereGeometry(0.27, 32, 32);
            const moonMat = new THREE.MeshStandardMaterial({
                map: texLoader.load(TEXTURES.moon),
                roughness: 0.9,
            });
            const moon = new THREE.Mesh(moonGeo, moonMat);
            const moonOrbit = new THREE.Object3D();
            moonOrbit.add(moon);
            moon.position.x = 2.5;
            planetMesh.add(moonOrbit);
            planetMesh.userData.moonOrbit = moonOrbit;
        }

        // ── SATURN SPECIAL: Textured ring ──
        if (data.name === "Saturn") {
            const ringGeo = new THREE.RingGeometry(data.size + 0.8, data.size + 3.2, 128);
            // Fix UV mapping for proper ring texture
            const pos = ringGeo.attributes.position;
            const uv = ringGeo.attributes.uv;
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i);
                const y = pos.getY(i);
                const dist = Math.sqrt(x * x + y * y);
                const innerR = data.size + 0.8;
                const outerR = data.size + 3.2;
                uv.setXY(i, (dist - innerR) / (outerR - innerR), 0.5);
            }
            const ringMat = new THREE.MeshStandardMaterial({
                map: texLoader.load(TEXTURES.saturnRing),
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.7,
                roughness: 0.9,
                depthWrite: false,
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = Math.PI / 2.3;
            planetMesh.add(ring);
        }

        // ── URANUS: Faint ring ──
        if (data.name === "Uranus") {
            const ringGeo = new THREE.RingGeometry(data.size + 0.5, data.size + 1.5, 64);
            const ringMat = new THREE.MeshStandardMaterial({
                color: 0x99BBCC,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.2,
                roughness: 0.9,
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = Math.PI / 2.5;
            planetMesh.add(ring);
        }

        scene.add(orbitSystem);
        orbitSystem.rotation.y = Math.random() * Math.PI * 2;

        planets.push({
            mesh: planetMesh,
            orbit: orbitSystem,
            speed: data.speed,
            rotationSpeed: 0.008 + Math.random() * 0.005,
            data: data,
            index: index,
        });
    });
}

// ============================================================
// PLANET NAV
// ============================================================
function buildPlanetNav() {
    const nav = document.getElementById('planet-nav');
    const defaultColors = {
        Mercury: '#A5A5A5', Venus: '#E8C373', Earth: '#2299DD', Mars: '#DD5533',
        Jupiter: '#D9A07E', Saturn: '#EAD6B8', Uranus: '#88CCE0', Neptune: '#3355CC'
    };
    planetsData.forEach((data, i) => {
        const color = defaultColors[data.name] || '#ffffff';
        const item = document.createElement('div');
        item.className = 'planet-nav-item';
        item.dataset.index = i;
        item.innerHTML = `
            <div class="planet-nav-dot" style="background:${color};color:${color}"></div>
            <span class="planet-nav-label">${data.name}</span>
        `;
        item.addEventListener('click', () => {
            showPlanetInfo(data);
            document.querySelectorAll('.planet-nav-item').forEach(n => n.classList.remove('active'));
            item.classList.add('active');
        });
        nav.appendChild(item);
    });
}

// ============================================================
// INTERACTIONS
// ============================================================
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
}

function onPointerDown(event) {

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    const intersects = raycaster.intersectObjects(scene.children, true);

    if (!intersects.length) return;

    let object = intersects[0].object;

    while (object) {

        const planet = planets.find(p => p.mesh === object);

        if (planet) {

            showPlanetInfo(planet.data);

            document
                .querySelectorAll(".planet-nav-item")
                .forEach(item => item.classList.remove("active"));

            const navItem = document.querySelector(
                `.planet-nav-item[data-index="${planet.index}"]`
            );

            if (navItem)
                navItem.classList.add("active");

            return;
        }

        object = object.parent;
    }
}

function showPlanetInfo(data) {
    const defaultColors = {
        Mercury: '#A5A5A5', Venus: '#E8C373', Earth: '#2299DD', Mars: '#DD5533',
        Jupiter: '#D9A07E', Saturn: '#EAD6B8', Uranus: '#88CCE0', Neptune: '#3355CC'
    };
    const panel = document.getElementById('planet-info');
    document.getElementById('planet-name').textContent = data.name;
    document.getElementById('planet-name').style.color = defaultColors[data.name] || '#4db8ff';
    document.getElementById('planet-desc').textContent = data.desc;
    document.getElementById('stat-distance').textContent = data.distAU;
    document.getElementById('stat-radius').textContent = data.size.toFixed(1);
    panel.classList.remove('hidden');
}

// ============================================================
// ANIMATION LOOP
// ============================================================
function animate() {
    requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();

    // Sun rotation
    if (sun) sun.rotation.y += 0.002;

    // Planets
    planets.forEach(p => {
        p.orbit.rotation.y += p.speed * speedMultiplier;
        p.mesh.rotation.y += p.rotationSpeed * speedMultiplier;

        // Earth clouds spin independently
        if (p.mesh.userData.clouds) {
            p.mesh.userData.clouds.rotation.y += 0.003 * speedMultiplier;
        }
        // Moon orbit
        if (p.mesh.userData.moonOrbit) {
            p.mesh.userData.moonOrbit.rotation.y += 0.03 * speedMultiplier;
        }
    });

    controls.update();
    composer.render();

    // FPS counter
    frameCount++;
    if (elapsed - lastFpsTime >= 1) {
        document.getElementById('fps-counter').textContent = frameCount + ' FPS';
        frameCount = 0;
        lastFpsTime = elapsed;
    }
}

// Run
init();