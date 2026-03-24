<?php
// Configuración de seguridad
header('Content-Type: text/plain');
$allowed_tokens = ["TuTokenSecreto123"]; // Cambiar por tu token

// Validar token
if (!isset($_POST['token']) || !in_array($_POST['token'], $allowed_tokens)) {
    die("Error: Token invalido");
}

// Validar datos de entrada
$sensor_value = isset($_POST['sensor_value']) ? (int)$_POST['sensor_value'] : null;
$concentration = isset($_POST['concentration']) ? (float)$_POST['concentration'] : null;

if ($sensor_value === null || $concentration === null) {
    die("Error: Datos invalidos");
}

// Configuración SQL Server
$serverName = "localhost"; // O IP interna del SQL Server
$connectionOptions = [
    "Database" => "NombreBD",
    "Uid" => "UsuarioSQL",
    "PWD" => "ContraseñaFuerte123"
];

// Conexión segura
try {
    $conn = sqlsrv_connect($serverName, $connectionOptions);
    
    if (!$conn) {
        throw new Exception("Error conexion: " . print_r(sqlsrv_errors(), true));
    }
    
    // Insertar usando parámetros (evita SQL Injection)
    $sql = "INSERT INTO Mediciones (sensor_value, concentration, fecha) 
            VALUES (?, ?, GETDATE())";
            
    $params = [$sensor_value, $concentration];
    $stmt = sqlsrv_query($conn, $sql, $params);
    
    if ($stmt === false) {
        throw new Exception("Error en query: " . print_r(sqlsrv_errors(), true));
    }
    
    echo "OK:Datos insertados";
    
} catch (Exception $e) {
    error_log($e->getMessage());
    die("Error en servidor");
} finally {
    if ($conn) sqlsrv_close($conn);
}
?>