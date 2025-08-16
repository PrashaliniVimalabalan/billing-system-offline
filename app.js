// Register Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register('sw.js');
            console.log('Service Worker registered with scope:', registration.scope);
        } catch (error) {
            console.error('Service Worker registration failed:', error);
        }
    });
}

/**
 * =================================================================
 * UI Module for non-blocking notifications and modals
 * =================================================================
 */
const UI = {
    showNotification(message, isError = false) {
        const container = document.getElementById('notification-container');
        if (!container) {
            const newContainer = document.createElement('div');
            newContainer.id = 'notification-container';
            document.body.appendChild(newContainer);
        }

        const notification = document.createElement('div');
        notification.className = `notification ${isError ? 'error' : ''}`;
        notification.textContent = message;
        document.getElementById('notification-container').appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 5000);
    },

    async showConfirmation(message) {
        return new Promise((resolve) => {
            const modal = document.createElement('div');
            modal.className = 'confirmation-modal';
            modal.innerHTML = `
                <div class="modal-content">
                    <p>${message}</p>
                    <button id="confirm-yes">Yes</button>
                    <button id="confirm-no">No</button>
                </div>
            `;
            document.body.appendChild(modal);

            document.getElementById('confirm-yes').onclick = () => {
                modal.remove();
                resolve(true);
            };
            document.getElementById('confirm-no').onclick = () => {
                modal.remove();
                resolve(false);
            };
        });
    }
};


/**
 * =================================================================
 * API Service Module for handling all network requests
 * =================================================================
 */
const ApiService = {
    async get(url) {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Network response was not ok: ${response.statusText}`);
        }
        return response.json();
    },
    async post(url, data, isFormData = false) {
        const options = {
            method: 'POST',
            body: isFormData ? data : JSON.stringify(data)
        };
        if (!isFormData) {
            options.headers = { 'Content-Type': 'application/json' };
        }
        const response = await fetch(url, options);
        return response.json();
    }
};


/**
 * =================================================================
 * Main Application Logic
 * =================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.id;
    if (page !== 'page-billing') {
        const logoutBtn = document.getElementById('logout-btn');

        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                // Here you might want to clear session/token if implemented
                window.location.href = 'index.html';
            });
        }
    }

    // Simple router based on body ID
    switch (page) {
        case 'page-products':
            ProductPage.init();
            break;
        case 'page-billing':
            BillingPage.init();
            break;
        case 'page-invoices':
            InvoicesPage.init();
            break;
        case 'page-reports':
            ReportsPage.init();
            break;
    }
});

/**
 * =================================================================
 * Generic Data Loading Function
 * =================================================================
 */
async function loadData(storeName, renderFn, apiUrl, context) {
    const render = renderFn.bind(context);
    try {
        const localData = await getAllData(storeName);
        // if (localData && localData.length > 0) {
        //     render(localData);
        // }

        const networkData = await ApiService.get(apiUrl);
        await clearData(storeName);
        await saveAllData(storeName, networkData);

        const mergedData = await getAllData(storeName);
        render(mergedData);
        return mergedData;

    } catch (error) {
        console.error(`Error loading data for ${storeName}:`, error);
        UI.showNotification(`Could not fetch latest ${storeName}. Displaying offline data.`, true);
        const localData = await getAllData(storeName);
        render(localData);
        return localData;
    }
}


/**
 * =================================================================
 * Non-destructive data saving function
 * =================================================================
 */
async function saveAllData(storeName, data) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        data.forEach(item => store.put(item)); // Using put to add/update

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

/**
 * =================================================================
 * IndexedDB Utility Functions
 * =================================================================
 */
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('pwa-pos-db', 1);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('products')) {
                db.createObjectStore('products', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('invoices')) {
                db.createObjectStore('invoices', { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains('sync-outbox')) {
                db.createObjectStore('sync-outbox', { autoIncrement: true });
            }
        };
        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject(event.target.error);
    });
}

function getAllData(storeName) {
    return openDB().then(db => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    });
}

function saveData(storeName, data) {
    return openDB().then(db => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(data);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    });
}

function deleteData(storeName, id) {
    return openDB().then(db => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(id);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    });
}


/**
 * =================================================================
 * Products Page Logic
 * =================================================================
 */
const ProductPage = {
    init() {
        this.loadProducts();
        document.getElementById('product-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addProduct();
        });
        document.querySelector('.close-button')?.addEventListener('click', this.closeEditModal);
        document.getElementById('edit-product-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.updateProduct();
        });
    },

    async loadProducts() {
        await loadData('products', this.renderProducts.bind(this), '/Project/api/get_products.php', this);
    },

    renderProducts(data) {
        const tableBody = document.getElementById('products-table-body');
        if (!tableBody) return;
        tableBody.innerHTML = '';

        if (!Array.isArray(data) || data.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4">No products found.</td></tr>';
            return;
        }

        data.forEach(product => {
            const row = tableBody.insertRow();
            row.innerHTML = `
                <td>${product.name}</td>
                <td>${product.price}</td>
                <td>${product.stock}</td>
                <td>
                    <button class="btn-primary btn-edit">Edit</button>
                    <button class="btn-danger btn-delete">Delete</button>
                </td>
            `;
            row.querySelector('.btn-edit').addEventListener('click', (e) => this.openEditModal(product, e));
            row.querySelector('.btn-delete').addEventListener('click', (e) => this.deleteProduct(product.id, e));
        });
    },

    openEditModal(product) {
        document.getElementById('edit-product-id').value = product.id;
        document.getElementById('edit-product-name').value = product.name;
        document.getElementById('edit-product-price').value = product.price;
        document.getElementById('edit-product-stock').value = product.stock;
        document.getElementById('edit-product-modal').classList.add('show');
    },

    closeEditModal() {
        document.getElementById('edit-product-modal').classList.remove('show');
    },

    async addProduct() {
        const form = document.getElementById('product-form');
        const product = {
            id: `local-${Date.now()}`,
            name: form.elements['product-name'].value,
            price: form.elements['product-price'].value,
            stock: form.elements['product-stock'].value,
        };

        // Optimistic UI update
        await saveData('products', product);
        this.loadProducts();
        form.reset();
        UI.showNotification('Product saved locally. Syncing in background...');

        try {
            const result = await ApiService.post('/Project/api/add_product.php', product);
            if (result.status !== 'success') {
                throw new Error(result.message);
            }
            UI.showNotification('Product synced successfully!');
        } catch (error) {
            console.error('Error adding product, queuing for sync:', error);
            await saveData('sync-outbox', { type: 'add-product', data: product });
            if ('serviceWorker' in navigator && 'SyncManager' in window) {
                navigator.serviceWorker.ready.then(sw => sw.sync.register('sync-products'));
            }
        }
    },

    async updateProduct() {
        const form = document.getElementById('edit-product-form');
        const product = {
            id: form.elements['edit-product-id'].value,
            name: form.elements['edit-product-name'].value,
            price: form.elements['edit-product-price'].value,
            stock: form.elements['edit-product-stock'].value,
        };

        // Optimistic UI update
        await saveData('products', product);
        this.closeEditModal();
        this.loadProducts();
        UI.showNotification('Product updated locally. Syncing in background...');

        try {
            const result = await ApiService.post('/Project/api/update_product.php', new FormData(form), true);
            if (result.status !== 'success') {
                throw new Error(result.message);
            }
            UI.showNotification('Product sync complete!');
        } catch (error) {
            console.error('Error updating product, queuing for sync:', error);
            await saveData('sync-outbox', { type: 'update-product', data: product });
            if ('serviceWorker' in navigator && 'SyncManager' in window) {
                navigator.serviceWorker.ready.then(sw => sw.sync.register('sync-update-product'));
            }
        }
    },

    async deleteProduct(id) {
        const confirmed = await UI.showConfirmation('Are you sure you want to delete this product?');
        if (!confirmed) return;

        // Optimistic UI update
        await deleteData('products', id);
        this.loadProducts();
        UI.showNotification('Product deleted locally. Syncing in background...');

        try {
            const formData = new FormData();
            formData.append('id', id);
            const result = await ApiService.post('/Project/api/delete_product.php', formData, true);
            if (result.status !== 'success') {
                throw new Error(result.message);
            }
            UI.showNotification('Deletion sync complete!');
        } catch (error) {
            console.error('Error deleting product, queuing for sync:', error);
            await saveData('sync-outbox', { type: 'delete-product', data: { id } });
            if ('serviceWorker' in navigator && 'SyncManager' in window) {
                navigator.serviceWorker.ready.then(sw => sw.sync.register('sync-delete-product'));
            }
        }
    }
};


/**
 * =================================================================
 * Billing Page Logic
 * =================================================================
 */
const BillingPage = {
    products: [],
    billItems: [],
    billTotal: 0,

    init() {
        this.loadProductsForBilling();
        document.getElementById('add-item-btn').addEventListener('click', () => this.addItemToBill());
        document.getElementById('save-bill-btn').addEventListener('click', () => this.saveBill());
    },

    async loadProductsForBilling() {
        const data = await loadData('products', this.renderProductOptions, '/Project/api/get_products.php', this);
        if (data) {
            this.products = data;
        }
    },

    renderProductOptions(data) {
        const select = document.getElementById('product-select');
        select.innerHTML = '<option value="">Select Product</option>';
        data.forEach(product => {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = `${product.name} - Rs.${product.price}`;
            select.appendChild(option);
        });
    },

    addItemToBill() {
        const productId = parseInt(document.getElementById('product-select').value);
        const quantity = parseInt(document.getElementById('product-quantity').value);

        if (!productId || !quantity || quantity < 1) {
            UI.showNotification('Please select a product and enter a valid quantity.', true);
            return;
        }

        const product = this.products.find(p => p.id == productId);
        if (!product) {
            UI.showNotification('Product not found.', true);
            return;
        }
        const subtotal = product.price * quantity;

        this.billItems.push({
            product_id: productId,
            name: product.name,
            price: product.price,
            quantity: quantity,
            subtotal: subtotal
        });

        this.billTotal += subtotal;
        this.renderBillTable();
    },

    renderBillTable() {
        const tbody = document.getElementById('bill-items-body');
        tbody.innerHTML = '';

        this.billItems.forEach(item => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td>${item.name}</td>
                <td>Rs.${item.price}</td>
                <td>${item.quantity}</td>
                <td>Rs.${item.subtotal.toFixed(2)}</td>
            `;
        });

        document.getElementById('bill-total').textContent = this.billTotal.toFixed(2);
    },
    
    resetBill() {
        this.billItems = [];
        this.billTotal = 0;
        this.renderBillTable();
        document.getElementById('customer-name').value = '';
        document.getElementById('product-quantity').value = '1';
        document.getElementById('product-select').value = '';
    },

    async saveBill() {
        const customerName = document.getElementById('customer-name').value;
        if (!customerName || this.billItems.length === 0) {
            UI.showNotification('Please enter customer name and add items to the bill.', true);
            return;
        }

        const invoice = {
            id: `local-${Date.now()}`, // Temporary local-only ID
            customer_name: customerName,
            total_amount: this.billTotal,
            created_at: new Date().toISOString(),
            items: this.billItems.map(item => ({
                product_id: item.product_id,
                quantity: item.quantity,
                price: item.price
            }))
        };

        // Optimistic UI update
        await saveData('invoices', invoice);
        this.resetBill();
        UI.showNotification('Invoice saved. Attempting to sync...');

        try {
            const result = await ApiService.post('/Project/api/add_invoice.php', invoice);
            if (result.status !== 'success') {
                throw new Error(result.message);
            }
            UI.showNotification('Invoice synced with server successfully!');
        } catch (error) {
            console.error('Error saving invoice, queuing for background sync:', error);
            await saveData('sync-outbox', { type: 'add-invoice', data: invoice });
            if ('serviceWorker' in navigator && 'SyncManager' in window) {
                navigator.serviceWorker.ready.then(sw => sw.sync.register('sync-invoices'));
            }
            UI.showNotification('Could not connect to server. Invoice saved for offline sync.');
        }
    }
};


/**
 * =================================================================
 * Invoices Page Logic
 * =================================================================
 */
const InvoicesPage = {
    init() {
        this.loadInvoices();
    },
    async loadInvoices() {
        await loadData('invoices', this.renderInvoicesTable, '/Project/api/get_invoices.php', this);
    },
    renderInvoicesTable(data) {
        const tbody = document.getElementById('invoices-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';
        if (!data || data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3">No invoices found.</td></tr>';
            return;
        }
        data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); // Show newest first
        data.forEach(invoice => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td>${invoice.customer_name}</td>
                <td>Rs.${invoice.total_amount}</td>
                <td>${new Date(invoice.created_at).toLocaleString()}</td>
            `;
        });
    }
};


/**
 * =================================================================
 * Reports Page Logic
 * =================================================================
 */
const ReportsPage = {
    salesChart: null,
    init() {
        this.loadInvoicesWithChart();
    },
    async loadInvoicesWithChart() {
        await loadData('invoices', (data) => {
            InvoicesPage.renderInvoicesTable(data); // Reuse invoice rendering
            this.renderSalesChart(data);
        }, '/Project/api/get_invoices.php', this);
    },
    renderSalesChart(data) {
        const ctx = document.getElementById('salesChart');
        if (!ctx) return;

        const salesByDate = {};
        if (data) {
            data.forEach(invoice => {
                const date = new Date(invoice.created_at).toISOString().split('T')[0];
                salesByDate[date] = (salesByDate[date] || 0) + parseFloat(invoice.total_amount);
            });
        }

        const labels = Object.keys(salesByDate).sort();
        const sales = labels.map(label => salesByDate[label]);

        if (this.salesChart) {
            this.salesChart.destroy();
        }

        this.salesChart = new Chart(ctx.getContext('2d'), {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Total Sales (Rs.)',
                    data: sales,
                    backgroundColor: 'rgba(46, 204, 113, 0.2)',
                    borderColor: 'rgba(39, 174, 96, 1)',
                    borderWidth: 2,
                    tension: 0.1
                }]
            },
            options: {
                responsive: true,
                scales: { y: { beginAtZero: true } }
            }
        });
    }
};
