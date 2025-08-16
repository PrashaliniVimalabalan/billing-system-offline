<?php
header('Content-Type: application/json');
require 'db.php';

$data = json_decode(file_get_contents("php://input"), true);

$name = $data['name'] ?? '';
$price = $data['price'] ?? 0;
$stock = $data['stock'] ?? 0;

if (!empty($name) && is_numeric($price) && is_numeric($stock)) {
    $stmt = $conn->prepare("INSERT INTO products (name, price, stock) VALUES (?, ?, ?)");
    $stmt->bind_param("sdi", $name, $price, $stock);

    if ($stmt->execute()) {
        $new_product_id = $conn->insert_id;
        echo json_encode(['status' => 'success', 'id' => $new_product_id]);
    } else {
        echo json_encode(['status' => 'error', 'message' => 'Failed to add product.']);
    }
    $stmt->close();
} else {
    echo json_encode(['status' => 'error', 'message' => 'Invalid input.']);
}

$conn->close();
?>
