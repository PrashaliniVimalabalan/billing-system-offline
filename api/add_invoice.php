<?php
header('Content-Type: application/json');
require 'db.php';

$data = json_decode(file_get_contents("php://input"), true);

$customer = $data['customer_name'] ?? '';
$total = $data['total_amount'] ?? 0;
$items = $data['items'] ?? [];

if (empty($customer) || !is_numeric($total) || empty($items) || !is_array($items)) {
    echo json_encode(["status" => "error", "message" => "Invalid input data."]);
    $conn->close();
    exit();
}

// Start transaction
$conn->begin_transaction();

try {
    // Insert invoice
    $stmt = $conn->prepare("INSERT INTO invoices (customer_name, total_amount) VALUES (?, ?)");
    $stmt->bind_param("sd", $customer, $total);
    $stmt->execute();
    $invoice_id = $conn->insert_id;
    $stmt->close();

    // Prepare statements for items and stock update
    $item_stmt = $conn->prepare("INSERT INTO invoice_items (invoice_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");
    $stock_stmt = $conn->prepare("UPDATE products SET stock = stock - ? WHERE id = ?");

    foreach ($items as $item) {
        $product_id = $item['product_id'];
        $quantity = $item['quantity'];
        $price = $item['price'];

        // Insert each item
        $item_stmt->bind_param("iiid", $invoice_id, $product_id, $quantity, $price);
        $item_stmt->execute();

        // Update product stock
        $stock_stmt->bind_param("ii", $quantity, $product_id);
        $stock_stmt->execute();
    }
    
    $item_stmt->close();
    $stock_stmt->close();

    // If all queries were successful, commit the transaction
    $conn->commit();
    echo json_encode(["status" => "success", "invoice_id" => $invoice_id]);

} catch (Exception $e) {
    // If any query fails, roll back the transaction
    $conn->rollback();
    echo json_encode(["status" => "error", "message" => "Transaction failed: " . $e->getMessage()]);
}

$conn->close();
?>
