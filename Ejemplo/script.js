
  let classifier;
  let imageModelURL = 'https://teachablemachine.withgoogle.com/models/yndbOlb_k/';
  let video;
  let label = "";


  function preload() {
    classifier = ml5.imageClassifier(imageModelURL + 'model.json');
  }

  function setup() {
    // Crear un lienzo y colocarlo en el contenedor
    const canvas = createCanvas(320, 260);
    canvas.parent('webcam-container');

    // Iniciar la cámara
    video = createCapture(VIDEO);
    video.size(320, 240);
    video.hide();

    // Clasificar cada 500ms (para mejor rendimiento)
    setInterval(() => classifyVideo(), 500);
  }

  // Función para dibujar el video en el canvas
  function draw() {
    image(video, 0, 0, width, height);
}

  function classifyVideo() {
    if (classifier && video) {
        classifier.classify(video, gotResult);
    }
}

  // When we get a result
  function gotResult(error, results) {
    if (error) {
        console.error(error);
        document.getElementById('label-container').textContent = "Error en la detección";
        return;
    }
    // Mostrar el resultado (etiqueta + confianza)
    label = `${results[0].label} (${Math.round(results[0].confidence * 100)}%)`;
    document.getElementById('label-container').textContent = label;
}