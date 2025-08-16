<?php
include 'db.php';

header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json");
header("Access-Control-Allow-Methods: POST");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

// Check if all required fields are set
if (!isset($_POST['id'], $_POST['name'], $_POST['price'], $_POST['stock'])) {
    echo json_encode(['status' => 'error', 'message' => 'Missing required fields']);
    exit;
}

$id = $_POST['id'];
$name = $_POST['name'];
$price = $_POST['price'];
$stock = $_POST['stock'];

// Validate data types
if (!is_string($name) || !is_numeric($price) || !filter_var($stock, FILTER_VALIDATE_INT)) {
    echo json_encode(['status' => 'error', 'message' => 'Invalid input data']);
    exit;
}

// Use INSERT ... ON DUPLICATE KEY UPDATE for an "upsert" operation
$stmt = $conn->prepare("
    INSERT INTO products (id, name, price, stock) 
    VALUES (?, ?, ?, ?) 
    ON DUPLICATE KEY UPDATE name = VALUES(name), price = VALUES(price), stock = VALUES(stock)
");
$stmt->bind_param("ssdi", $id, $name, $price, $stock);

if ($stmt->execute()) {
    echo json_encode(['status' => 'success', 'message' => 'Product updated successfully']);
} else {
    echo json_encode(['status' => 'error', 'message' => 'Error updating record: ' . $stmt->error]);
}

$stmt->close();
$conn->close();
?>
