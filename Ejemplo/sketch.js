// Configuración del modelo
let classifier;
let video;
let serial;
let serialBtn;
let predictionsDiv;
let serialLog;
const MODEL_URL = 'https://teachablemachine.withgoogle.com/models/yndbOlb_k/';

function preload() {
  classifier = ml5.imageClassifier(MODEL_URL + 'model.json');
}

function setup() {
  // 1. Configura canvas con tamaño fijo
  const canvas = createCanvas(640, 480);
  canvas.parent('videoContainer');
  canvas.elt.style.display = 'block'; // Asegura visibilidad
  
  // 2. Configura video con manejo de errores
  video = createCapture(VIDEO, {
    width: 640,
    height: 480
  });
  
  video.on('error', () => {
    console.error('Error al acceder a la cámara');
    alert('No se pudo acceder a la cámara. Verifica los permisos.');
  });
  
  video.hide();
  
  // 3. Elementos UI
  serialBtn = select('#serialBtn');
  predictionsDiv = select('#predictions');
  serialLog = select('#serialLog');
  
  // 4. Inicia clasificación
  setTimeout(() => {
    if (!video.loadedmetadata) {
      console.warn('Video no cargado, reintentando...');
      video.loadedmetadata = true;
      video.size(width, height);
    }
    classifyVideo();
  }, 1000);
}

function draw() {
  clear();
  
  // 5. Dibuja video solo si está disponible
  if (video && video.width > 0) {
    push();
    translate(width, 0);
    scale(-1, 1);
    image(video, 0, 0, width, height);
    pop();
  } else {
    background(0);
    fill(255);
    text('Cargando cámara...', 20, 40);
  }
}


async function classifyVideo() {
  const results = await classifier.classify(video.elt);
  showPredictions(results);
  
  // Enviar comando si la confianza > 90%
  if (results[0].confidence > 0.9) {
    const command = `CLASS_${results[0].label.split(' ')[1]}\n`;
    if (serial.serialport) {
      serial.write(command);
      serialLog.html(`<strong>Enviado:</strong> ${command}`);
    }
  }
  
  classifyVideo();
}

function showPredictions(results) {
  let html = '<h3>Predicciones:</h3>';
  results.forEach(r => {
    html += `<div>${r.label}: ${nf(r.confidence * 100, 2, 1)}%</div>`;
  });
  predictionsDiv.html(html);
}

async function connectSerial() {
  if (!navigator.serial) {
    alert("Web Serial no soportado. Usa Chrome/Edge 89+.");
    return;
  }
  
  try {
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    serial.open(port);
    serialBtn.html('✅ Conectado');
  } catch (err) {
    console.error("Error de conexión:", err);
    serialBtn.html('❌ Error');
  }
}