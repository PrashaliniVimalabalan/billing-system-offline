<?php
$host = 'localhost';
$user = 'root';
$pass = '';
$dbname = 'smart_bills';

// Create connection using mysqli
$conn = new mysqli($host, $user, $pass, $dbname);

// Set charset
$conn->set_charset("utf8mb4");

// Check connection
if ($conn->connect_error) {
    // Stop execution and display error
    die("Connection failed: " . $conn->connect_error);
}
?>
