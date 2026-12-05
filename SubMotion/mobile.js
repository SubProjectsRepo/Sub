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
const calibrateButton = document.getElementById("calibrateButton");
const gammaValue = document.getElementById("gammaValue");
const betaValue = document.getElementById("betaValue");
const xValue = document.getElementById("xValue");
const zValue = document.getElementById("zValue");
const hintText = document.getElementById("hintText");

let latestOrientation = null;
let neutralOrientation = null;
let sensorActive = false;
let lastUpdateAt = 0;

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function setStatus(message, connected = false) {
    statusElement.textContent = message;
    statusElement.classList.toggle("connected", connected);
}

function setPositionReadout(x, z) {
    xValue.textContent = x.toFixed(2);
    zValue.textContent = z.toFixed(2);
}

// Start the existing Sub Engine and create a small test arena.
engine();
addGround(0x26374a, 14);
setPlayerPosition(0, 8, 11);
setCameraLookAt(0, 0.3, 0);
createRemoteBall();

function handleOrientation(event) {
    if (typeof event.beta !== "number" || typeof event.gamma !== "number") {
        return;
    }

    latestOrientation = {
        beta: event.beta,
        gamma: event.gamma
    };

    gammaValue.textContent = `${event.gamma.toFixed(1)}°`;
    betaValue.textContent = `${event.beta.toFixed(1)}°`;
    calibrateButton.disabled = false;

    if (!neutralOrientation) {
        setStatus("Data ze senzorů přicházejí", true);
        hintText.textContent = "Drž telefon v poloze, která má být středem, a klepni na Kalibrovat střed.";
        return;
    }

    // Convert tilt relative to the calibrated starting position into X/Z movement.
    const relativeGamma = event.gamma - neutralOrientation.gamma;
    const relativeBeta = event.beta - neutralOrientation.beta;
    const x = clamp(relativeGamma / 25, -1, 1) * 3.2;
    const z = clamp(relativeBeta / 25, -1, 1) * 3.2;

    // Avoid sending redundant updates more often than needed.
    const now = performance.now();
    if (now - lastUpdateAt < 25) return;
    lastUpdateAt = now;

    setRemoteBallPosition(x, z);
    setPositionReadout(x, z);
}

async function enableMotionSensors() {
    if (!window.isSecureContext) {
        throw new Error("Senzory vyžadují zabezpečené HTTPS připojení. Otevři veřejnou HTTPS adresu aplikace.");
    }

    if (typeof DeviceOrientationEvent === "undefined") {
        throw new Error("Tento prohlížeč neposkytuje data o orientaci zařízení.");
    }

    // iOS Safari requires this permission request to happen directly after a button tap.
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
        const permission = await DeviceOrientationEvent.requestPermission();
        if (permission !== "granted") {
            throw new Error("Přístup k pohybovým senzorům nebyl povolen.");
        }
    }

    if (!sensorActive) {
        window.addEventListener("deviceorientation", handleOrientation, true);
        sensorActive = true;
    }

    startButton.disabled = true;
    startButton.textContent = "Senzory povoleny";
    setStatus("Čekám na data ze senzorů…", true);
    hintText.textContent = "Lehce pohni telefonem. Až uvidíš hodnoty náklonu, nastav výchozí polohu tlačítkem Kalibrovat střed.";
}

startButton.addEventListener("click", async () => {
    startButton.disabled = true;
    setStatus("Žádám o povolení senzorů…");

    try {
        await enableMotionSensors();
    } catch (error) {
        setStatus(error.message || "Senzory se nepodařilo zapnout.");
        startButton.disabled = false;
    }
});

calibrateButton.addEventListener("click", () => {
    if (!latestOrientation) {
        setStatus("Zatím nemám data ze senzorů.");
        hintText.textContent = "Počkej, až Safari začne zobrazovat hodnoty náklonu, a pak kalibruj střed.";
        return;
    }

    neutralOrientation = { ...latestOrientation };
    setRemoteBallPosition(0, 0);
    setPositionReadout(0, 0);
    setStatus("Střed nastaven · můžeš naklánět", true);
    hintText.textContent = "Hotovo. Nakláněj iPhone doleva, doprava, dopředu a dozadu. Opětovnou kalibrací nastavíš nový střed.";
});
