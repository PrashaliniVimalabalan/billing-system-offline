<?php
header('Content-Type: application/json');
require 'db.php';

$sql = "SELECT * FROM invoices ORDER BY created_at DESC";
$result = $conn->query($sql);

$invoices = [];
if ($result && $result->num_rows > 0) {
    while($row = $result->fetch_assoc()) {
        $invoices[] = $row;
    }
}

echo json_encode($invoices);

$conn->close();
?>
