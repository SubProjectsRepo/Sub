/* Sub Engine, ALL RIGHTS RESERVED */
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from './config.js';

// GLOBAL VARIABLES
let scene, camera, renderer, controls, loadingManager, loadingOverlay, loadingFile;
const clock = new THREE.Clock();

// Physics & Input State
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false;
let isSprinting = false, canJump = false;

// Engine Memory
const allObjects = [];    // For Chunk System
const solidHitboxes = []; // For Collisions
const playerBox = new THREE.Box3(); // Player collision box

// UI
const uiFps = document.getElementById('ENGINE-fps');
const uiPos = document.getElementById('ENGINE-pos');
const uiChunks = document.getElementById('ENGINE-chunks');
const uiTarget = document.getElementById('ENGINE-target');
const uiDebug = document.getElementById('ENGINE-ui');
const blocker = document.getElementById('ENGINE-blocker');
const resumeButton = document.getElementById('ENGINE-resumeButton');
const quitButton = document.getElementById('ENGINE-quitButton');

// Raycaster & Interaction System (NEW)
const raycaster = new THREE.Raycaster();
const screenCenter = new THREE.Vector2(0, 0); // Always 0,0 in ThreeJS for absolute center
let currentIntersect = null; // Stores the object currently being looked at

// Frame calculation
let frames = 0, lastTime = performance.now();
let playerPosition;

// Motion demo: one sphere controlled by linear acceleration from the iPhone.
let remoteBall = null;
const remoteBallTarget = new THREE.Vector3(0, 0.65, 0);

if (uiDebug) {
    uiDebug.style.display = CONFIG.debugUIMode ? "block" : "none";
}

// INITIALIZATION
export function engine() {
    const container = document.getElementById('engine');
    if (!container) {
        console.error('Engine container #engine not found!');
        return;
    }

    // --- ADD THIS BLOCK TO AUTOMATICALLY BUILD AND WIRE THE LOADING SCREEN ---
    loadingManager = new THREE.LoadingManager();
    
    loadingOverlay = document.createElement('div');
    loadingOverlay.id = 'ENGINE-loadingOverlay';
    
    const loadingText = document.createElement('div');
    loadingText.id = 'ENGINE-loadingText';
    loadingText.innerText = 'Loading...';
    
    loadingFile = document.createElement('div');
    loadingFile.id = 'ENGINE-loadingFile';
    
    loadingOverlay.appendChild(loadingText);
    loadingOverlay.appendChild(loadingFile);
    container.appendChild(loadingOverlay); // Injected without manual HTML setup
    
    // Wire up Loading Manager triggers
    loadingManager.onStart = (url) => {
        loadingOverlay.style.display = 'flex';
        // Extract filename from full path (e.g., "models/tree.glb" -> "tree.glb")
        loadingFile.innerText = url.split('/').pop().split('?')[0];
    };
    
    loadingManager.onProgress = (url) => {
        loadingFile.innerText = url.split('/').pop().split('?')[0];
    };
    
    loadingManager.onLoad = () => {
        loadingOverlay.style.display = 'none';
    };

    const crosshair = document.createElement('div');
    crosshair.id = 'ENGINE-crosshair';
    container.appendChild(crosshair);

    // 1. Scene Setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    if (CONFIG.fogEnabled) {
        scene.fog = new THREE.FogExp2(0x87ceeb, 0.01);
    }

    // 2. Camera Setup (Use container dimensions, not window)
    camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
    setPlayerPosition(0, 0, 0);

    // 3. Renderer Setup
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Mount to the specific container instead of document.body
    container.appendChild(renderer.domElement);

    setupLighting();
    setupControls(container); // Pass container to scope the input

    // 4. Robust Resize Handling
    const resizeObserver = new ResizeObserver(() => {
        // Prevent errors if container is completely hidden (e.g., display: none)
        if (container.clientWidth === 0 || container.clientHeight === 0) return;

        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
    
    // Start watching the container for ANY layout changes
    resizeObserver.observe(container);

    animate();
}

// CONTROLS
// Accept the container parameter to scope the PointerLock target
function setupControls(container) {
    // Mobile motion demo does not need mouse-lock controls.
    // Keep the original desktop controls when their UI elements exist.
    if (!resumeButton || !blocker) {
        controls = null;
        return;
    }

    // Lock controls to the engine container, not the whole body
    controls = new PointerLockControls(camera, container);

    resumeButton.addEventListener('click', () => controls.lock());
    controls.addEventListener('lock', () => blocker.style.display = 'none');
    controls.addEventListener('unlock', () => blocker.style.display = 'flex');

    const onKeyDown = (event) => {
        switch (event.code) {
            case 'KeyW': moveForward = true; break;
            case 'KeyA': moveLeft = true; break;
            case 'KeyS': moveBackward = true; break;
            case 'KeyD': moveRight = true; break;
            case 'ShiftLeft': isSprinting = true; break;
            case 'Space': 
                if (canJump) {
                    velocity.y += CONFIG.jumpForce;
                    canJump = false;
                }
                break;
        }
    };

    const onKeyUp = (event) => {
        switch (event.code) {
            case 'KeyW': moveForward = false; break;
            case 'KeyA': moveLeft = false; break;
            case 'KeyS': moveBackward = false; break;
            case 'KeyD': moveRight = false; break;
            case 'ShiftLeft': isSprinting = false; break;
        }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousedown', (event) => {
        // Left click (button 0) only works if controls are locked and an object is targeted
        if (controls.isLocked && event.button === 0) {
            if (currentIntersect && currentIntersect.userData.onClick) {
                currentIntersect.userData.onClick(); // Execute stored function
            }
        }
    });
}

// LIGHTING
function setupLighting() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(20, 50, 20);
    sun.castShadow = true;
    
    // Optimize shadow map
    sun.shadow.camera.left = -50;
    sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 50;
    sun.shadow.camera.bottom = -50;
    scene.add(sun);
}

// CORE FUNCTIONS (Importing)

/**
 * Loads a GLB/GLTF model.
 * @param {string} url - Path to the .glb
 * @param {number} x, y, z - World position
 * @param {number} scale - Size modifier
 * @param {boolean} solid - If true, generates a bounding box for collisions
 * @param {function} event - Optional callback function to run when clicked
 */
export function addObject(url, x, y, z, scale, solid, event = null) {
    const loader = new GLTFLoader(loadingManager);
    
    loader.load(url, (gltf) => {
        const model = gltf.scene;
        model.position.set(x, y, z);
        model.scale.set(scale, scale, scale);
        
        // --- NEW: Attach interaction metadata to the model ---
        model.userData.fileName = url.split('/').pop().split('?')[0];
        model.userData.isInteractable = true;
        if (event) {
            model.userData.onClick = event; // Store the function reference safely
        }
        // ---------------------------------------------------
        
        // Enable shadows
        model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        scene.add(model);

        // ... rest of your chunk and collision baking logic stays exactly the same
        const chunkX = Math.floor(x / CONFIG.chunkSize);
        const chunkZ = Math.floor(z / CONFIG.chunkSize);
        allObjects.push({ model, chunkX, chunkZ });

        if (solid) {
            const box = new THREE.Box3().setFromObject(model);
            const triangles = [];
            
            // Ensure world matrices are updated before vertex baking
            model.updateMatrixWorld(true);
            
            model.traverse((child) => {
                if (child.isMesh) {
                    const geometry = child.geometry;
                    const position = geometry.attributes.position;
                    const index = geometry.index;
                    
                    if (position) {
                        const vA = new THREE.Vector3();
                        const vB = new THREE.Vector3();
                        const vC = new THREE.Vector3();
                        
                        // Extract and transform mesh faces to absolute world space
                        if (index) {
                            for (let i = 0; i < index.count; i += 3) {
                                vA.fromBufferAttribute(position, index.getX(i)).applyMatrix4(child.matrixWorld);
                                vB.fromBufferAttribute(position, index.getX(i+1)).applyMatrix4(child.matrixWorld);
                                vC.fromBufferAttribute(position, index.getX(i+2)).applyMatrix4(child.matrixWorld);
                                triangles.push(new THREE.Triangle(vA.clone(), vB.clone(), vC.clone()));
                            }
                        } else {
                            for (let i = 0; i < position.count; i += 3) {
                                vA.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
                                vB.fromBufferAttribute(position, i+1).applyMatrix4(child.matrixWorld);
                                vC.fromBufferAttribute(position, i+2).applyMatrix4(child.matrixWorld);
                                triangles.push(new THREE.Triangle(vA.clone(), vB.clone(), vC.clone()));
                            }
                        }
                    }
                }
            });
            
            solidHitboxes.push({ box, triangles });
            
            // Debug Mode: Draw collision boxes
            if (CONFIG.debugHelperMode) {
                const helper = new THREE.Box3Helper(box, 0xff0000);
                scene.add(helper);
            }
        }
    }, undefined, (error) => {
        console.error("Failed to load: " + url, error);
    });
}

// PHYSICS & COLLISIONS

function checkCollisions(boxToCheck) {
    for (let i = 0; i < solidHitboxes.length; i++) {
        const hitbox = solidHitboxes[i];
        
        // 1. Broad Phase: Fast outer-boundary safety gate check
        if (boxToCheck.intersectsBox(hitbox.box)) {
            
            // 2. Narrow Phase: High-accuracy geometric check against individual triangles
            for (let j = 0; j < hitbox.triangles.length; j++) {
                if (boxToCheck.intersectsTriangle(hitbox.triangles[j])) {
                    return true; // True physical intersection found
                }
            }
        }
    }
    return false;
}

function updatePhysics(delta) {
    if (!controls || !controls.isLocked) return;

    // Apply Gravity
    velocity.y -= CONFIG.gravity * delta;

    // 1. Get explicit horizontal camera vectors (ignore looking up/down tilt)
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0; 
    forward.normalize();

    const right = new THREE.Vector3();
    right.crossVectors(forward, camera.up).normalize(); // Correct cross product for True Right

    // 2. Calculate direction intent from WASD inputs
    const moveDirection = new THREE.Vector3();
    if (moveForward)  moveDirection.add(forward);
    if (moveBackward) moveDirection.sub(forward);
    if (moveLeft)     moveDirection.sub(right);
    if (moveRight)    moveDirection.add(right);
    moveDirection.normalize();

    // 3. Scale by frame-rate independent speed
    const speed = isSprinting ? CONFIG.sprintSpeed : CONFIG.playerSpeed;
    velocity.x = moveDirection.x * speed;
    velocity.z = moveDirection.z * speed;

    const moveX = velocity.x * delta;
    const moveZ = velocity.z * delta;
    const moveY = velocity.y * delta;

const radius = 0.5;
    const height = 2.0;

    // --- NOVÁ LOGIKA: Sledujeme, jestli stojíme nohama pevně na zemi ---
    let isGrounded = false; 

    // 1. Move X axis
    camera.position.x += moveX;
    playerBox.setFromCenterAndSize(
        new THREE.Vector3(camera.position.x, camera.position.y - height/2, camera.position.z),
        new THREE.Vector3(radius*2, height, radius*2)
    );
    if (checkCollisions(playerBox)) {
        let steppedUp = false;
        for (let s = 0.05; s <= CONFIG.stepHeight; s += 0.05) {
            playerBox.setFromCenterAndSize(
                new THREE.Vector3(camera.position.x, (camera.position.y + s) - height/2, camera.position.z),
                new THREE.Vector3(radius*2, height, radius*2)
            );
            if (!checkCollisions(playerBox)) {
                camera.position.y += s;
                steppedUp = true;
                
                // Pokud nevyskakujeme nahoru (skok), ale jdeme po terénu, jsme na zemi!
                if (velocity.y <= 0) {
                    isGrounded = true;
                    velocity.y = 0; // Vynulujeme gravitaci, ať nás netahá zbytečně dolů
                }
                break;
            }
        }
        if (!steppedUp) {
            camera.position.x -= moveX; 
        }
    }

    // 2. Move Z axis
    camera.position.z += moveZ;
    playerBox.setFromCenterAndSize(
        new THREE.Vector3(camera.position.x, camera.position.y - height/2, camera.position.z),
        new THREE.Vector3(radius*2, height, radius*2)
    );
    if (checkCollisions(playerBox)) {
        let steppedUp = false;
        for (let s = 0.05; s <= CONFIG.stepHeight; s += 0.05) {
            playerBox.setFromCenterAndSize(
                new THREE.Vector3(camera.position.x, (camera.position.y + s) - height/2, camera.position.z),
                new THREE.Vector3(radius*2, height, radius*2)
            );
            if (!checkCollisions(playerBox)) {
                camera.position.y += s;
                steppedUp = true;
                
                if (velocity.y <= 0) {
                    isGrounded = true;
                    velocity.y = 0;
                }
                break;
            }
        }
        if (!steppedUp) {
            camera.position.z -= moveZ;
        }
    }

    // 3. Move Y axis (Gravitace & Skok)
    // Finální moveY počítáme až teď, protože stepping nám mohl velocity.y vynulovat!
    const finalMoveY = velocity.y * delta; 
    
    camera.position.y += finalMoveY;
    playerBox.setFromCenterAndSize(
        new THREE.Vector3(camera.position.x, camera.position.y - height/2, camera.position.z),
        new THREE.Vector3(radius*2, height, radius*2)
    );
    if (checkCollisions(playerBox)) {
        camera.position.y -= finalMoveY;
        // Pokud padáme a narazíme (dopadli jsme na zem)
        if (velocity.y < 0) {
            velocity.y = 0;
            isGrounded = true;
        }
    }

    // A teprve na konci framu s jistotou řekneme, jestli může hráč skákat
    canJump = isGrounded;

    // Floor fallback (if missing solid ground object)
    if (camera.position.y < height) {
        camera.position.y = height;
        velocity.y = 0;
        canJump = true;
    }
}

// CHUNK SYSTEM & RENDER LOOP
function updateChunks() {
    const playerChunkX = Math.floor(camera.position.x / CONFIG.chunkSize);
    const playerChunkZ = Math.floor(camera.position.z / CONFIG.chunkSize);
    let active = 0;

    allObjects.forEach(obj => {
        const distX = Math.abs(obj.chunkX - playerChunkX);
        const distZ = Math.abs(obj.chunkZ - playerChunkZ);
        
        if (Math.max(distX, distZ) <= CONFIG.renderDistance) {
            obj.model.visible = true;
            active++;
        } else {
            obj.model.visible = false;
        }
    });

    if (uiChunks) uiChunks.innerText = `${active} / ${allObjects.length}`;
}

// NEW: RAYCAST TARGETING
function updateRaycaster() {
    if (!controls || !controls.isLocked) return;

    raycaster.setFromCamera(screenCenter, camera);

    const targetModels = allObjects.map(obj => obj.model).filter(m => m.visible);
    const intersects = raycaster.intersectObjects(targetModels, true);

    if (intersects.length > 0 && intersects[0].distance <= CONFIG.maxInteractDistanace) {
        let object = intersects[0].object;

        while (object.parent && !object.userData.isInteractable) {
            object = object.parent;
        }

        if (object.userData.isInteractable) {
            currentIntersect = object;
            if (uiTarget) uiTarget.innerText = object.userData.fileName;
            return;
        }
    }

    currentIntersect = null;
    if (uiTarget) uiTarget.innerText = 'none';
}

// UPDATE RENDER LOOP
function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.1); 
    
    // Dynamically update mouse look speed
    if (controls) {
        controls.pointerSpeed = CONFIG.mouseSensitivity / 0.002;
    }
    
    updatePhysics(delta);
    updateChunks();
    updateRaycaster();

    // Smooth movement so small sensor changes do not make the sphere jitter.
    if (remoteBall) {
        const blend = 1 - Math.exp(-14 * delta);
        remoteBall.position.x += (remoteBallTarget.x - remoteBall.position.x) * blend;
        remoteBall.position.z += (remoteBallTarget.z - remoteBall.position.z) * blend;
    }

    renderer.render(scene, camera);

    // Calculate FPS
    frames++;
    const time = performance.now();
    if (time >= lastTime + 1000) {
        if (uiFps) uiFps.innerText = frames;
        frames = 0;
        lastTime = time;
    }
    
    // Update Pos UI
    playerPosition = `${camera.position.x.toFixed(1)}, ${(camera.position.y - 2).toFixed(1)}, ${camera.position.z.toFixed(1)}`;
    if (uiPos) uiPos.innerText = playerPosition;
}

window.addEventListener("keydown", async (event) => {
    if (event.key.toLowerCase() === "x" && event.ctrlKey) {
        try {
            await navigator.clipboard.writeText(playerPosition);
            console.log(playerPosition);
            console.log("You can use this for addObject(). Just press CTRL+V.")
        } catch (error) {
            console.error("Error:", error);
        }
    }
});

// SCENE SYSTEM
export function changeScene(sceneFunction) {
    // 1. Deep Clear all current 3D objects to free GPU memory
    for (let i = scene.children.length - 1; i >= 0; i--) {
        const child = scene.children[i];
        
        // Keep core engine elements (Lights and Camera) safe
        if (!child.isLight && !child.isCamera) {
            
            // Recursively find all meshes inside the object and destroy their data
            child.traverse((obj) => {
                if (obj.isMesh) {
                    if (obj.geometry) obj.geometry.dispose();
                    if (obj.material) {
                        // Handle both single materials and arrays of materials
                        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
                        materials.forEach(mat => {
                            mat.dispose();
                            if (mat.map) mat.map.dispose(); // Free texture images
                        });
                    }
                }
            });
            
            // Finally, remove the root object from the scene graph
            scene.remove(child);
        }
    }

    // 2. Clear Engine Memory (Reset chunks and collisions for garbage collection)
    allObjects.length = 0;
    solidHitboxes.length = 0;

    // 3. Reset Physics and Input State (Prevent ghost momentum)
    setPlayerPosition(0, 0, 0);
    velocity.set(0, 0, 0);
    moveForward = false; moveBackward = false; moveLeft = false; moveRight = false;
    isSprinting = false; canJump = false;

    // 4. Load new scene if one was provided
    if (sceneFunction) {
        sceneFunction();
    }

    if (CONFIG.fogEnabled) {
        scene.fog = new THREE.FogExp2(0x87ceeb, 0.01);
    } else {
        scene.fog = null; // Zásadní: Smaže mlhu, pokud ji nová scéna nechce
    }
};

/**
* Creates a ground plane with a repeating image texture.
* @param {string} texturePath - Path to the image (PNG, JPG, WebP)
* @param {number} width - Total width of the ground plane
* @param {number} length - Total length of the ground plane
* @param {number} repeatX - How many times the image tiles horizontally
* @param {number} repeatY - How many times the image tiles vertically
*/

export function addGroundTexture(texturePath, width = 1000, length = 1000, repeatX = 50, repeatY = 50) {
    // 1. Create the mathematical shape using exact dimensions
    const geometry = new THREE.PlaneGeometry(width, length);

    // 2. Load the image file
    const textureLoader = new THREE.TextureLoader(loadingManager);
    const texture = textureLoader.load(texturePath);

    // 3. Configure the texture to tile instead of stretch
    // wrapS is the horizontal (U) axis, wrapT is the vertical (V) axis
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    
    // Ensure colors look correct under standard Three.js lighting
    texture.colorSpace = THREE.SRGBColorSpace;

    // 4. Apply the texture to a Standard Material so it catches shadows and sunlight
    const material = new THREE.MeshStandardMaterial({ 
        map: texture 
    });

    // 5. Build the physical object, lay it flat, and add it to the world
    const ground = new THREE.Mesh(geometry, material);
    ground.rotation.x = -Math.PI / 2; // Tilt 90 degrees to lay flat
    ground.receiveShadow = true;
    
    scene.add(ground);
}

export function addGround(colorHex = 0x3d8c40, size = 1000) {
    const geometry = new THREE.PlaneGeometry(size, size);
    const material = new THREE.MeshStandardMaterial({ color: colorHex });
    const ground = new THREE.Mesh(geometry, material);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
}

export function setPlayerPosition(x, y, z) {
    if (camera) {
        camera.position.set(x, y, z);
    }
}

// Creates the demo sphere. This keeps Three.js details inside the engine.
export function createRemoteBall() {
    if (!scene) {
        throw new Error("Call engine() before createRemoteBall().");
    }

    if (remoteBall) {
        scene.remove(remoteBall);
        remoteBall.geometry.dispose();
        remoteBall.material.dispose();
    }

    const geometry = new THREE.SphereGeometry(0.65, 32, 24);
    const material = new THREE.MeshStandardMaterial({
        color: 0x168cff,
        roughness: 0.32,
        metalness: 0.05
    });

    remoteBall = new THREE.Mesh(geometry, material);
    remoteBall.position.set(0, 0.65, 0);
    remoteBall.castShadow = true;
    remoteBall.receiveShadow = true;
    scene.add(remoteBall);

    remoteBallTarget.set(0, 0.65, 0);
    return remoteBall;
}

// The display page sends X/Z coordinates received from the iPhone.
export function setRemoteBallPosition(x, z) {
    if (!remoteBall || !Number.isFinite(x) || !Number.isFinite(z)) return;

    remoteBallTarget.x = THREE.MathUtils.clamp(x, -4, 4);
    remoteBallTarget.z = THREE.MathUtils.clamp(z, -4, 4);
}

// Points the camera at a chosen position without exposing the camera itself.
export function setCameraLookAt(x, y, z) {
    if (camera) camera.lookAt(x, y, z);
}