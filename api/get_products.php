<?php
header('Content-Type: application/json');
require 'db.php';

$sql = "SELECT * FROM products ORDER BY name ASC";
$result = $conn->query($sql);

$products = [];
if ($result && $result->num_rows > 0) {
    while($row = $result->fetch_assoc()) {
        // Ensure numeric types are correctly cast
        $row['id'] = (int)$row['id'];
        $row['price'] = (float)$row['price'];
        $row['stock'] = (int)$row['stock'];
        $products[] = $row;
    }
}

echo json_encode($products);

$conn->close();
?>
