// Configuración
const CONFIG = {
    confianzaMinima: 0.85,
    intervaloDeteccion: 500,
    intentosMaximos: 5,
    claseDefault: "9",
    mapeoClases: {
        "Perro": "0",
        "Gato": "1",
        "Pájaro": "2"
    }
};

// Variables globales
let modelUrl = 'https://teachablemachine.withgoogle.com/models/yndbOlb_k/model.json';
let classifier, video, serial;
let currentLabel = "";
let lastSentLabel = "";
let serialConnectionAttempts = 0;
let lastDetectionTime = 0;

// Elementos del DOM
const resultDiv = document.getElementById('result');
const statusDiv = document.getElementById('serialStatus');
const reconnectBtn = document.getElementById('reconnectSerial');

function preload() {
    classifier = ml5.imageClassifier(modelUrl, () => {
        console.log('Modelo cargado');
    }).catch(err => {
        console.error("Error cargando modelo:", err);
        resultDiv.textContent = "Error cargando el modelo";
    });
}

// Inicialización de p5.js
function setup() {
    const canvas = createCanvas(640, 480);
    canvas.parent('videoContainer');
    
    // Configurar cámara
    video = createCapture(VIDEO);
    video.size(width, height);
    video.hide();

    // Event listeners
    reconnectBtn.addEventListener('click', initSerial);

    // Iniciar conexión serial
    initSerial();
    
    // Iniciar clasificación
    classifyVideo();
}

function draw() {
    background(0);
    image(video, 0, 0, width, height);
}

// Funciones de serial
async function initSerial() {
    try {
        if (!navigator.serial) throw new Error("WebSerial no soportado");
        
        statusDiv.textContent = "Conectando...";
        reconnectBtn.style.display = 'none';
        
        const port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        serial = port;
        
        statusDiv.textContent = "Conectado!";
        statusDiv.className = "connected";
        console.log("Conexión serial establecida");
        serialConnectionAttempts = 0;
    } catch (err) {
        handleSerialError(err);
    }
}

async function handleSerialError(err) {
    serialConnectionAttempts++;
    console.error(`Intento ${serialConnectionAttempts}:`, err.message);
    
    if (serialConnectionAttempts < CONFIG.intentosMaximos) {
        statusDiv.textContent = `Reintentando (${serialConnectionAttempts}/${CONFIG.intentosMaximos})...`;
        setTimeout(initSerial, 2000);
    } else {
        statusDiv.textContent = `Error: ${err.message}`;
        statusDiv.className = "disconnected";
        reconnectBtn.style.display = 'block';
    }
}

// Funciones de clasificación
async function classifyVideo() {
    try {
        const results = await classifier.classify(video);
        processResults(results);
    } catch (error) {
        console.error("Error en clasificación:", error);
        resultDiv.textContent = "Error en detección";
    }
    
    setTimeout(classifyVideo, CONFIG.intervaloDeteccion);
}

function processResults(results) {
    if (!results || results.length === 0) {
        sendToArduino(CONFIG.claseDefault);
        resultDiv.textContent = "No se detectó nada";
        resultDiv.className = "";
        return;
    }

    const { label, confidence } = results[0];
    const confidencePercent = Math.round(confidence * 100);
    currentLabel = `${label} (${confidencePercent}%)`;
    resultDiv.textContent = currentLabel;

    resultDiv.classList.toggle('detection-high', confidence >= CONFIG.confianzaMinima);
    resultDiv.classList.toggle('detection-low', confidence < CONFIG.confianzaMinima);

    if (confidence >= CONFIG.confianzaMinima) {
        const arduinoCode = CONFIG.mapeoClases[label] || CONFIG.claseDefault;
        sendToArduino(arduinoCode);
    } else if (Date.now() - lastDetectionTime > 3000) {
        sendToArduino(CONFIG.claseDefault);
        lastDetectionTime = Date.now();
    }
}

async function sendToArduino(code) {
    if (!serial?.writable || code === lastSentLabel) return;
    
    try {
        const writer = serial.writable.getWriter();
        await writer.write(new TextEncoder().encode(code));
        await writer.releaseLock();
        
        lastSentLabel = code;
        console.log(`Enviado a Arduino: ${code}`);
    } catch (err) {
        console.error("Error enviando dato:", err);
        await initSerial();
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    new p5();
    
    if (!navigator.serial) {
        statusDiv.textContent = "Error: Actualiza a Chrome/Edge para usar WebSerial";
        statusDiv.className = "disconnected";
        reconnectBtn.style.display = 'none';
    }
});