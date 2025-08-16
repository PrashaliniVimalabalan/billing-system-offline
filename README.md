# Billing and Invoicing System

This is a web-based application for managing billing and invoices. It allows users to track products, create invoices, and view reports.

## Features

*   **Dashboard:** Provides an overview of the billing and invoicing system.
*   **Products:** Manage products, including adding, updating, and deleting products.
*   **Invoices:** Create and manage invoices.
*   **Reports:** View reports on sales and other metrics.

## Technologies Used

*   **Frontend:** HTML, CSS, JavaScript
*   **Backend:** PHP
*   **Database:** MySQL

## Setup and Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/your-username/your-repository.git
    ```
2.  **Import the database:**
    - Create a new database in your MySQL server.
    - Import the `DB.sql` file into the newly created database.
3.  **Configure the database connection:**
    - Open the `api/db.php` file.
    - Update the database connection details (hostname, username, password, and database name).
4.  **Run the application:**
    - Place the project files in your web server's root directory (e.g., `htdocs` for XAMPP).
    - Open the application in your web browser.

## API Endpoints

*   `api/add_invoice.php`: Add a new invoice.
*   `api/add_product.php`: Add a new product.
*   `api/delete_product.php`: Delete a product.
*   `api/get_invoices.php`: Get a list of invoices.
*   `api/get_products.php`: Get a list of products.
*   `api/update_product.php`: Update a product.
