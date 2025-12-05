// ==========================================
// 3D AQUARIUM SETUP
// ==========================================

const FISH_COUNT = 30;
const BOUNDS = 15;

let scene, camera, renderer;
let fishList = [];
const clock = new THREE.Clock();
let currentState = 'SWIMMING'; // SWIMMING, FOCUSED

// Initialize on load
window.onload = init;

function init() {
    const container = document.getElementById('canvas-container');
    if (!container) {
        console.error("Canvas container missing!");
        return;
    }

    // 1. SCENE & CAMERA
    scene = new THREE.Scene();
    // Deep blue background/fog
    scene.background = new THREE.Color(0x0a0e17);
    scene.fog = new THREE.FogExp2(0x0a0e17, 0.03);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 0, 15);

    // 2. RENDERER
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    // 3. LIGHTING
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x00ffff, 1);
    dirLight.position.set(10, 20, 10);
    scene.add(dirLight);

    const pointLight = new THREE.PointLight(0xff00ff, 1, 50);
    pointLight.position.set(-10, 5, 0);
    scene.add(pointLight);

    // 4. GENERATE FISH
    for (let i = 0; i < FISH_COUNT; i++) {
        createFish(i);
    }

    // 5. PARTICLES
    addParticles();

    // 6. EVENTS
    window.addEventListener('resize', onWindowResize, false);

    // START LOOP
    animate();
}

function createFish(index) {
    const fishGroup = new THREE.Group();

    // --- GEOMETRY CONSTRUCTION ---

    // BODY: Stretched Sphere
    const bodyGeo = new THREE.SphereGeometry(0.5, 16, 16);
    bodyGeo.scale(0.8, 1.0, 2.0); // Make it long
    const bodyMat = new THREE.MeshPhongMaterial({
        color: 0x00aaff,
        shininess: 100,
        specular: 0xffffff
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    fishGroup.add(body);

    // TAIL: Cone
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -1.0); // At the back
    fishGroup.add(tailPivot);

    const tailGeo = new THREE.ConeGeometry(0.4, 0.8, 16);
    tailGeo.rotateX(Math.PI / 2); // Point back
    tailGeo.rotateZ(Math.PI / 2); // Flatten vertically? No, flatten sideways
    tailGeo.scale(0.5, 1, 1); // Flatten
    const tailMat = new THREE.MeshPhongMaterial({ color: 0xff00ff });
    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.position.set(0, 0, -0.4);
    tailPivot.add(tail);

    // EYES
    const eyeGeo = new THREE.SphereGeometry(0.1, 8, 8);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });

    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(0.25, 0.2, 0.6);
    fishGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(-0.25, 0.2, 0.6);
    fishGroup.add(rightEye);


    // --- PLACEMENT ---
    fishGroup.position.set(
        (Math.random() - 0.5) * BOUNDS * 2,
        (Math.random() - 0.5) * BOUNDS,
        (Math.random() - 0.5) * BOUNDS - 5
    );

    fishGroup.rotation.y = Math.random() * Math.PI * 2;

    // --- DATA ---
    fishGroup.userData = {
        speed: 0.04 + Math.random() * 0.05,
        turnRef: 0,
        tailPivot: tailPivot,
        wobbleSpeed: 5 + Math.random() * 5
    };

    scene.add(fishGroup);
    fishList.push(fishGroup);
}

function addParticles() {
    const geo = new THREE.BufferGeometry();
    const pos = [];
    for (let i = 0; i < 300; i++) {
        pos.push(
            (Math.random() - 0.5) * 50,
            (Math.random() - 0.5) * 50,
            (Math.random() - 0.5) * 50
        );
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, opacity: 0.3, transparent: true });
    const parts = new THREE.Points(geo, mat);
    scene.add(parts);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);

    const time = clock.getElapsedTime();

    fishList.forEach((fish, idx) => {
        const u = fish.userData;

        // 1. ANIMATION: Tail Wag
        u.tailPivot.rotation.y = Math.sin(time * u.wobbleSpeed) * 0.5;

        // 2. MOVEMENT
        if (currentState === 'SWIMMING') {
            fish.translateZ(u.speed); // Move locally forward

            // Bounds Check
            if (fish.position.length() > BOUNDS) {
                // Turn towards center
                const target = new THREE.Vector3(0, 0, 0);
                const dummy = new THREE.Object3D();
                dummy.position.copy(fish.position);
                dummy.lookAt(target);
                fish.quaternion.slerp(dummy.quaternion, 0.05);
            } else {
                // Random wander
                fish.rotation.y += Math.sin(time * 0.5 + idx) * 0.02;
                // Level out roll/pitch
                fish.rotation.z *= 0.95;
                fish.rotation.x *= 0.95;
            }

        } else if (currentState === 'FOCUSED') {
            // Turn towards camera
            const target = camera.position.clone();
            const dummy = new THREE.Object3D();
            dummy.position.copy(fish.position);
            dummy.lookAt(target);
            fish.quaternion.slerp(dummy.quaternion, 0.04);

            // Hover
            fish.position.y += Math.sin(time + idx) * 0.005;
        }
    });

    renderer.render(scene, camera);
}

// API for external control
window.setAquariumState = function (state) {
    console.log("Setting State:", state);
    currentState = state;
}
