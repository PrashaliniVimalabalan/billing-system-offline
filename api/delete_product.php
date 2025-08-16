<?php
include 'db.php';

// Allow CORS if your PWA calls it from localhost
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json");
header("Access-Control-Allow-Methods: POST");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

if (!isset($_POST['id'])) {
    echo json_encode(['status' => 'error', 'message' => 'Missing product ID']);
    exit;
}

$id = $_POST['id'];

// Attempt to delete the product; it's okay if it doesn't exist on the server
$stmt = $conn->prepare("DELETE FROM products WHERE id = ?");
$stmt->bind_param("s", $id);

if ($stmt->execute()) {
    echo json_encode([
        'status' => 'success',
        'message' => 'Product deleted successfully'
    ]);
} else {
    echo json_encode([
        'status' => 'error',
        'message' => 'Error deleting record: ' . $stmt->error
    ]);
}

$stmt->close();
$conn->close();
?>
