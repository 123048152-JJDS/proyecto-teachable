// Configuración
const CONFIG = {
    confianzaMinima: 0.7,
    claseDefault: "9",
    mapeoClases: {
        "apaga": "0",
        "enciende": "1",
        "Ruido de fondo": "9"
    }
};

// Variables globales
let modelUrl = 'https://teachablemachine.withgoogle.com/models/AY6xP2QXK/';
let classifier, mic, serial;
let currentLabel = "";
let lastSentLabel = "";
let serialConnectionAttempts = 0;
let isListening = false;

// Elementos del DOM
const resultDiv = document.getElementById('result');
const statusDiv = document.getElementById('serialStatus');
const reconnectBtn = document.getElementById('reconnectBtn');
const startBtn = document.getElementById('startBtn');
const spectrogramDiv = document.getElementById('spectrogram');

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    if (!navigator.serial) {
        statusDiv.textContent = "Error: Usa Chrome/Edge para conectar con ESP32";
        statusDiv.className = "disconnected";
        reconnectBtn.style.display = 'none';
    }

    reconnectBtn.addEventListener('click', initSerial);
    startBtn.addEventListener('click', toggleListening);
    initSerial();
});

// Conexión serial
async function initSerial() {
    try {
        if (!navigator.serial) {
            throw new Error("Web Serial no está soportado en este navegador");
        }

        statusDiv.textContent = "Selecciona tu ESP32...";
        reconnectBtn.style.display = 'none';

        const port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        serial = port;

        statusDiv.textContent = "Conectado al ESP32!";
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

// Alternar detección de sonido
function toggleListening() {
    if (isListening) {
        stopListening();
    } else {
        startListening();
    }
}

// Iniciar detección de sonido
function startListening() {
    if (!classifier) {
        initSoundModel();
        return;
    }

    if (!mic) {
        mic = new p5.AudioIn();
        mic.start(() => {
            isListening = true;
            startBtn.textContent = "Detener Reconocimiento";
            startBtn.classList.add('stop-btn');
            resultDiv.textContent = "Escuchando...";
            console.log("Micrófono activado");
        }, (err) => {
            console.error("Error al acceder al micrófono:", err);
            resultDiv.textContent = "Error: Permiso denegado para micrófono";
        });
    } else {
        isListening = true;
        startBtn.textContent = "Detener Reconocimiento";
        startBtn.classList.add('stop-btn');
        resultDiv.textContent = "Escuchando...";
    }
}

// Detener detección de sonido
function stopListening() {
    isListening = false;
    startBtn.textContent = "Iniciar Reconocimiento de Voz";
    startBtn.classList.remove('stop-btn');
    resultDiv.textContent = "Reconocimiento detenido";
    console.log("Detección detenida");
}

// Inicializar modelo de sonido
function initSoundModel() {
    resultDiv.textContent = "Cargando modelo de sonido...";
    
    classifier = ml5.soundClassifier(modelUrl + 'model.json', (err, model) => {
        if (err) {
            console.error("Error al cargar el modelo:", err);
            resultDiv.textContent = "Error al cargar el modelo";
            return;
        }
        
        console.log("Modelo de sonido cargado!");
        startListening();
        
        // Configurar clasificación continua
        classifier.classify((err, results) => {
            if (err || !isListening) return;
            processResults(results);
        });
    });
}

// Procesar resultados
function processResults(results) {
    if (!results || results.length === 0) {
        sendToArduino(CONFIG.claseDefault);
        resultDiv.textContent = "No se detectó sonido";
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
        
        // Solo enviar si no es ruido de fondo
        if (label !== "Ruido de fondo") {
            sendToArduino(arduinoCode);
            // Animación de feedback
            resultDiv.classList.add('command-detected');
            setTimeout(() => {
                resultDiv.classList.remove('command-detected');
            }, 1000);
        }
    }
}

// Enviar datos al ESP32
async function sendToArduino(code) {
    if (!serial?.writable || code === lastSentLabel) return;
    
    try {
        const writer = serial.writable.getWriter();
        await writer.write(new TextEncoder().encode(code));
        await writer.releaseLock();
        lastSentLabel = code;
        console.log(`Enviado a ESP32: ${code}`);
    } catch (err) {
        console.error("Error enviando dato:", err);
        handleSerialError(err);
    }
}