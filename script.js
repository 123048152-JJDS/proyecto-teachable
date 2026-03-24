// Configuración
const CONFIG = {
    confianzaMinima: 0.85,
    intervaloDeteccion: 500,
    intentosMaximos: 3,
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

// Elementos del DOM
const resultDiv = document.getElementById('result');
const statusDiv = document.getElementById('serialStatus');
const reconnectBtn = document.getElementById('reconnectBtn');

// Precarga el modelo de ML
function preload() {
    classifier = ml5.imageClassifier(modelUrl, () => {
        console.log("Modelo cargado correctamente");
    });
}

// Configuración inicial
function setup() {
    const canvas = createCanvas(640, 480);
    canvas.parent('videoContainer');
    
    video = createCapture(VIDEO);
    video.size(width, height);
    video.hide();

    reconnectBtn.addEventListener('click', initSerial);
    initSerial();
    classifyVideo();
}

// Dibuja el video
function draw() {
    background(0);
    image(video, 0, 0, width, height);
}

// Conexión serial
async function initSerial() {
    try {
        if (!navigator.serial) {
            throw new Error("Web Serial no está soportado en este navegador");
        }

        statusDiv.textContent = "Selecciona tu Arduino...";
        reconnectBtn.style.display = 'none';

        const port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        serial = port;

        statusDiv.textContent = "Conectado al Arduino!";
        statusDiv.className = "connected";
        serialConnectionAttempts = 0;
        
    } catch (err) {
        handleSerialError(err);
    }
}

// Manejo de errores
async function handleSerialError(err) {
    console.error("Error serial:", err);
    statusDiv.textContent = `Error: ${err.message}`;
    statusDiv.className = "disconnected";
    reconnectBtn.style.display = 'block';
}

// Clasificación de video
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

// Procesa resultados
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
    }
}

// Envía datos al Arduino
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
        handleSerialError(err);
    }
}

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    new p5();
    
    if (!navigator.serial) {
        statusDiv.textContent = "Error: Usa Chrome/Edge para conectar con Arduino";
        statusDiv.className = "disconnected";
        reconnectBtn.style.display = 'none';
    }
});