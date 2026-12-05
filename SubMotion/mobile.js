import {
    engine,
    addGround,
    setPlayerPosition,
    setCameraLookAt,
    createRemoteBall,
    setRemoteBallPosition
} from "./engine.js";

const statusElement = document.getElementById("motionStatus");
const startButton = document.getElementById("startButton");
const resetButton = document.getElementById("resetButton");
const accelerationXValue = document.getElementById("accelerationXValue");
const accelerationZValue = document.getElementById("accelerationZValue");
const xValue = document.getElementById("xValue");
const zValue = document.getElementById("zValue");
const hintText = document.getElementById("hintText");

// The demo uses linear acceleration only. It never reads device orientation or gyroscope data.
const DEAD_ZONE = 0.85;          // Ignore small sensor noise (m/s²).
const ACCELERATION_GAIN = 1.8;  // Converts phone acceleration into ball acceleration.
const FRICTION = 3.2;            // Slows the ball down after each movement.
const MAX_SPEED = 5.0;
const POSITION_LIMIT = 3.35;

let sensorActive = false;
let lastMotionAt = 0;
let filteredAccelerationX = 0;
let filteredAccelerationZ = 0;
let ballX = 0;
let ballZ = 0;
let ballVelocityX = 0;
let ballVelocityZ = 0;

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function setStatus(message, connected = false) {
    statusElement.textContent = message;
    statusElement.classList.toggle("connected", connected);
}

function setPositionReadout() {
    xValue.textContent = ballX.toFixed(2);
    zValue.textContent = ballZ.toFixed(2);
}

function applyDeadZone(value) {
    const magnitude = Math.abs(value);
    if (magnitude <= DEAD_ZONE) return 0;
    return Math.sign(value) * (magnitude - DEAD_ZONE);
}

function resetBall() {
    ballX = 0;
    ballZ = 0;
    ballVelocityX = 0;
    ballVelocityZ = 0;
    filteredAccelerationX = 0;
    filteredAccelerationZ = 0;
    lastMotionAt = 0;

    setRemoteBallPosition(ballX, ballZ);
    setPositionReadout();
    setStatus(sensorActive ? "Koule resetována · senzory aktivní" : "Koule resetována", sensorActive);
    hintText.textContent = "Pohybuj telefonem v prostoru. Koule se po pohybu chvíli setrvačností doklouže a sama zpomalí.";
}

// Start the existing Sub Engine and create a small test arena.
engine();
addGround(0x26374a, 14);
setPlayerPosition(0, 8, 11);
setCameraLookAt(0, 0.3, 0);
createRemoteBall();

function handleMotion(event) {
    const acceleration = event.acceleration;

    // `acceleration` excludes gravity, so simply tilting the phone does not move the ball.
    if (!acceleration || typeof acceleration.x !== "number" || typeof acceleration.z !== "number") {
        setStatus("Akcelerometr neposkytuje lineární zrychlení.");
        hintText.textContent = "Tento prohlížeč neposlal data acceleration. Zkus Safari na iPhonu a znovu povol senzory.";
        return;
    }

    const rawX = clamp(acceleration.x, -20, 20);
    const rawZ = clamp(acceleration.z, -20, 20);

    accelerationXValue.textContent = `${rawX.toFixed(2)} m/s²`;
    accelerationZValue.textContent = `${rawZ.toFixed(2)} m/s²`;

    const now = performance.now();
    if (lastMotionAt === 0) {
        lastMotionAt = now;
        setStatus("Akcelerometr aktivní", true);
        return;
    }

    // Clamp dt so a delayed browser event cannot create a large movement jump.
    const deltaTime = clamp((now - lastMotionAt) / 1000, 0.005, 0.05);
    lastMotionAt = now;

    // Smooth sensor noise, then remove tiny movements around zero.
    const smoothing = 0.35;
    filteredAccelerationX += (rawX - filteredAccelerationX) * smoothing;
    filteredAccelerationZ += (rawZ - filteredAccelerationZ) * smoothing;

    const movementX = applyDeadZone(filteredAccelerationX);
    const movementZ = applyDeadZone(filteredAccelerationZ);

    // Integrate acceleration into a short-lived velocity, with friction to limit drift.
    ballVelocityX += movementX * ACCELERATION_GAIN * deltaTime;
    ballVelocityZ += movementZ * ACCELERATION_GAIN * deltaTime;
    ballVelocityX = clamp(ballVelocityX, -MAX_SPEED, MAX_SPEED);
    ballVelocityZ = clamp(ballVelocityZ, -MAX_SPEED, MAX_SPEED);

    const frictionFactor = Math.exp(-FRICTION * deltaTime);
    ballVelocityX *= frictionFactor;
    ballVelocityZ *= frictionFactor;

    ballX = clamp(ballX + ballVelocityX * deltaTime, -POSITION_LIMIT, POSITION_LIMIT);
    ballZ = clamp(ballZ + ballVelocityZ * deltaTime, -POSITION_LIMIT, POSITION_LIMIT);

    if (Math.abs(ballX) >= POSITION_LIMIT) ballVelocityX = 0;
    if (Math.abs(ballZ) >= POSITION_LIMIT) ballVelocityZ = 0;

    setRemoteBallPosition(ballX, ballZ);
    setPositionReadout();
    setStatus("Akcelerometr aktivní · pohyb zachycen", true);
}

async function enableMotionSensors() {
    if (!window.isSecureContext) {
        throw new Error("Senzory vyžadují zabezpečené HTTPS připojení. Otevři veřejnou HTTPS adresu aplikace.");
    }

    if (typeof DeviceMotionEvent === "undefined") {
        throw new Error("Tento prohlížeč neposkytuje pohybový akcelerometr.");
    }

    // iOS Safari requires this permission request to happen directly after a button tap.
    if (typeof DeviceMotionEvent.requestPermission === "function") {
        const permission = await DeviceMotionEvent.requestPermission();
        if (permission !== "granted") {
            throw new Error("Přístup k pohybovým senzorům nebyl povolen.");
        }
    }

    if (!sensorActive) {
        window.addEventListener("devicemotion", handleMotion, true);
        sensorActive = true;
    }

    startButton.disabled = true;
    startButton.textContent = "Akcelerometr aktivní";
    setStatus("Čekám na pohyb telefonu…", true);
    hintText.textContent = "Drž iPhone displejem k sobě. Pohybuj s ním doleva/doprava a směrem k sobě/od sebe. Samotné naklánění nemá kouli posunout.";
}

startButton.addEventListener("click", async () => {
    startButton.disabled = true;
    setStatus("Žádám o povolení akcelerometru…");

    try {
        await enableMotionSensors();
    } catch (error) {
        setStatus(error.message || "Akcelerometr se nepodařilo zapnout.");
        startButton.disabled = false;
    }
});

resetButton.addEventListener("click", resetBall);
